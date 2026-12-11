package dev.floon.preview

import android.os.Handler
import android.os.Looper
import androidx.webkit.ProxyConfig
import androidx.webkit.ProxyController
import androidx.webkit.WebViewFeature
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.IOException
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executor
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException
import java.util.concurrent.Semaphore
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import kotlin.concurrent.thread

/** The most a socket hands the app at once: one message to floon carries it. */
private const val MOST_AT_ONCE = 32 * 1024

/**
 * A proxy on the phone's loopback for the app's web views, whose
 * connections the app carries to floon; and the web views set to use it
 * for a project's hosts only.
 */
class FloonPreviewModule : Module() {
  private var server: ServerSocket? = null
  private val sockets = ConcurrentHashMap<Int, Client>()
  private val nextSocket = AtomicInteger(1)
  private val main: Executor = Executor { Handler(Looper.getMainLooper()).post(it) }

  override fun definition() = ModuleDefinition {
    Name("FloonPreview")
    Events("onAccept", "onData", "onEnd", "onClose")

    AsyncFunction("start") {
      synchronized(this@FloonPreviewModule) {
        server?.let { return@AsyncFunction it.localPort }
        // Only the phone itself reaches it.
        val listening = ServerSocket(0, 64, InetAddress.getByName("127.0.0.1"))
        server = listening
        thread(name = "floon-preview", isDaemon = true) { accept(listening) }
        listening.localPort
      }
    }

    // Whether this phone's web views can be routed: not with an old WebView.
    Function("supported") {
      WebViewFeature.isFeatureSupported(WebViewFeature.PROXY_OVERRIDE) &&
        WebViewFeature.isFeatureSupported(WebViewFeature.PROXY_OVERRIDE_REVERSE_BYPASS)
    }

    Function("stop") { stop() }

    // The key goes to the web view itself, which answers floon's 407 with it.
    AsyncFunction("route") { port: Int, hosts: List<String>, _: String, promise: Promise ->
      // Only the project's hosts go to floon, the rest of the web as ever.
      if (!WebViewFeature.isFeatureSupported(WebViewFeature.PROXY_OVERRIDE) ||
        !WebViewFeature.isFeatureSupported(WebViewFeature.PROXY_OVERRIDE_REVERSE_BYPASS)
      ) {
        promise.resolve(false)
        return@AsyncFunction
      }
      val config = ProxyConfig.Builder()
        .addProxyRule("127.0.0.1:$port")
        .setReverseBypassEnabled(true)
        // localhost and loopback addresses go to the proxy too: they are floon's computer's.
        .removeImplicitRules()
      hosts.forEach { config.addBypassRule(it) }
      main.execute {
        ProxyController.getInstance().setProxyOverride(config.build(), main) { promise.resolve(true) }
      }
    }

    AsyncFunction("unroute") { promise: Promise -> unroute { promise.resolve(null) } }

    Function("write") { socket: Int, data: ByteArray -> sockets[socket]?.write(data) }
    Function("end") { socket: Int -> sockets[socket]?.end() }
    Function("close") { socket: Int -> sockets[socket]?.close() }
    Function("allow") { socket: Int, bytes: Int -> sockets[socket]?.allow(bytes) }

    // The app reloads or goes: the web views no longer reach for the proxy.
    OnDestroy {
      stop()
      unroute {}
    }
  }

  /** The web views use no proxy again; then `done`. */
  private fun unroute(done: () -> Unit) {
    if (!WebViewFeature.isFeatureSupported(WebViewFeature.PROXY_OVERRIDE)) return done()
    main.execute { ProxyController.getInstance().clearProxyOverride(main) { done() } }
  }

  private fun accept(listening: ServerSocket) {
    while (!listening.isClosed) {
      val accepted = try {
        listening.accept()
      } catch (_: IOException) {
        break
      }
      accepted.tcpNoDelay = true
      val client = Client(nextSocket.getAndIncrement(), accepted)
      sockets[client.id] = client
      sendEvent("onAccept", mapOf("socket" to client.id))
      client.start()
    }
  }

  private fun stop() {
    synchronized(this) {
      try {
        server?.close()
      } catch (_: IOException) {
      }
      server = null
    }
    sockets.values.forEach { it.close() }
  }

  /** One connection of the browser. */
  private inner class Client(val id: Int, private val socket: Socket) {
    /** How much more it may read: as floon grants it. */
    private val allowed = Semaphore(0)
    private val writer: ExecutorService = Executors.newSingleThreadExecutor()
    private val closed = AtomicBoolean(false)
    /** The thread that reads it: woken when it closes, should it wait for credit. */
    @Volatile private var reader: Thread? = null

    fun start() {
      reader = thread(name = "floon-preview-$id", isDaemon = true) { read() }
      // Closed before it started reading: it does not wait.
      if (closed.get()) reader?.interrupt()
    }

    private fun read() {
      val input = try {
        socket.getInputStream()
      } catch (_: IOException) {
        return close()
      }
      val buffer = ByteArray(MOST_AT_ONCE)
      try {
        while (!closed.get()) {
          allowed.acquire()
          // All it may read now; what it does not read this time stays allowed.
          val granted = 1 + allowed.drainPermits()
          val read = input.read(buffer, 0, minOf(MOST_AT_ONCE, granted))
          if (read < 0) {
            sendEvent("onEnd", mapOf("socket" to id))
            return
          }
          if (granted > read) allowed.release(granted - read)
          sendEvent("onData", mapOf("socket" to id, "data" to buffer.copyOf(read)))
        }
      } catch (_: IOException) {
        close()
      } catch (_: InterruptedException) {
        close()
      }
    }

    fun allow(bytes: Int) {
      if (bytes > 0) allowed.release(bytes)
    }

    fun write(data: ByteArray) = onWriter {
      socket.getOutputStream().apply {
        write(data)
        flush()
      }
    }

    fun end() = onWriter { socket.shutdownOutput() }

    /** Runs `work` in order on the writer, unless it is closed: also while it closes. */
    private fun onWriter(work: () -> Unit) {
      if (closed.get()) return
      try {
        writer.execute {
          try {
            work()
          } catch (_: IOException) {
            close()
          }
        }
      } catch (_: RejectedExecutionException) {
      }
    }

    fun close() {
      if (!closed.compareAndSet(false, true)) return
      sockets.remove(id)
      writer.shutdown()
      reader?.interrupt()
      try {
        socket.close()
      } catch (_: IOException) {
      }
      sendEvent("onClose", mapOf("socket" to id))
    }
  }
}
