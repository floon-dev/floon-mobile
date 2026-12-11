import ExpoModulesCore
import Network
import WebKit

/// The most a socket hands the app at once: one message to floon carries it.
private let mostAtOnce = 32 * 1024

/// A proxy on the phone's loopback for the app's web views, whose
/// connections the app carries to floon; and the web views set to use it
/// for a project's hosts only. WebKit speaks to it with CONNECT, for
/// plain HTTP too, which floon reads on its side.
public class FloonPreviewModule: Module {
  private let queue = DispatchQueue(label: "dev.floon.preview")
  private var listener: NWListener?
  private var port: UInt16?
  private var clients: [Int: Client] = [:]
  private var nextSocket = 1

  public func definition() -> ModuleDefinition {
    Name("FloonPreview")
    Events("onAccept", "onData", "onEnd", "onClose")

    AsyncFunction("start") { (promise: Promise) in
      self.queue.async { self.start(promise) }
    }

    Function("stop") {
      self.queue.async { self.stop() }
    }

    AsyncFunction("route") { (port: Int, hosts: [String], key: String) async -> Bool in
      guard #available(iOS 17.0, *), let port = NWEndpoint.Port(rawValue: UInt16(port)) else { return false }
      var proxy = ProxyConfiguration(httpCONNECTProxy: .hostPort(host: "127.0.0.1", port: port))
      // The key floon serves this browser by: no other app on the phone has it.
      proxy.applyCredential(username: "floon", password: key)
      // Only the project's hosts go to floon, the rest of the web as ever.
      proxy.matchDomains = hosts
      await MainActor.run { WKWebsiteDataStore.default().proxyConfigurations = [proxy] }
      return true
    }

    AsyncFunction("unroute") { () async in
      guard #available(iOS 17.0, *) else { return }
      await MainActor.run { WKWebsiteDataStore.default().proxyConfigurations = [] }
    }

    Function("write") { (socket: Int, data: Data) in
      self.queue.async { self.clients[socket]?.write(data) }
    }
    Function("end") { (socket: Int) in
      self.queue.async { self.clients[socket]?.end() }
    }
    Function("close") { (socket: Int) in
      self.queue.async { self.clients[socket]?.close() }
    }
    Function("allow") { (socket: Int, bytes: Int) in
      self.queue.async { self.clients[socket]?.allow(bytes) }
    }

    OnDestroy {
      self.queue.async { self.stop() }
    }
  }

  private func start(_ promise: Promise) {
    if let port {
      return promise.resolve(Int(port))
    }
    do {
      let parameters = NWParameters.tcp
      // Only the phone itself reaches it.
      parameters.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: .any)
      let listener = try NWListener(using: parameters)
      listener.newConnectionHandler = { [weak self] connection in self?.accept(connection) }
      listener.stateUpdateHandler = { [weak self] state in
        guard let self else { return }
        switch state {
        case .ready:
          self.port = listener.port?.rawValue
          promise.resolve(Int(listener.port?.rawValue ?? 0))
        case .failed(let error):
          self.listener = nil
          promise.reject("ERR_PROXY", "The proxy could not listen: \(error)")
        default:
          break
        }
      }
      self.listener = listener
      listener.start(queue: queue)
    } catch {
      promise.reject("ERR_PROXY", "The proxy could not listen: \(error)")
    }
  }

  private func stop() {
    listener?.cancel()
    listener = nil
    port = nil
    clients.values.forEach { $0.close() }
  }

  private func accept(_ connection: NWConnection) {
    let id = nextSocket
    nextSocket += 1
    let client = Client(id: id, connection: connection, module: self)
    clients[id] = client
    sendEvent("onAccept", ["socket": id])
    connection.start(queue: queue)
  }

  fileprivate func closed(_ id: Int) {
    clients[id] = nil
    sendEvent("onClose", ["socket": id])
  }

  fileprivate func data(_ id: Int, _ data: Data) {
    sendEvent("onData", ["socket": id, "data": data])
  }

  fileprivate func ended(_ id: Int) {
    sendEvent("onEnd", ["socket": id])
  }

  /// One connection of the browser; used on the module's queue only.
  private final class Client {
    let id: Int
    private let connection: NWConnection
    private weak var module: FloonPreviewModule?
    /// How much more it may read: as floon grants it.
    private var allowed = 0
    private var reading = false
    private var done = false

    init(id: Int, connection: NWConnection, module: FloonPreviewModule) {
      self.id = id
      self.connection = connection
      self.module = module
      connection.stateUpdateHandler = { [weak self] state in
        switch state {
        case .failed, .cancelled: self?.close()
        default: break
        }
      }
    }

    func allow(_ bytes: Int) {
      allowed += bytes
      read()
    }

    private func read() {
      guard !reading, !done, allowed > 0 else { return }
      reading = true
      connection.receive(minimumIncompleteLength: 1, maximumLength: min(allowed, mostAtOnce)) {
        [weak self] data, _, isComplete, error in
        guard let self else { return }
        self.reading = false
        if let data, !data.isEmpty {
          self.allowed -= data.count
          self.module?.data(self.id, data)
        }
        if isComplete {
          self.module?.ended(self.id)
        } else if error != nil {
          self.close()
        } else {
          self.read()
        }
      }
    }

    func write(_ data: Data) {
      connection.send(content: data, completion: .contentProcessed { [weak self] error in
        if error != nil { self?.close() }
      })
    }

    func end() {
      connection.send(content: nil, contentContext: .finalMessage, isComplete: true, completion: .idempotent)
    }

    func close() {
      guard !done else { return }
      done = true
      connection.cancel()
      module?.closed(id)
    }
  }
}
