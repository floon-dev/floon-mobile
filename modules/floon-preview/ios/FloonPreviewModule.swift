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
  /// Where it listens, once it does: the web views are routed there.
  private var port: UInt16?
  /// Who waits for it to listen.
  private var waiting: [Promise] = []
  /// It should listen: once iOS took the port, while the app was away, it listens there again.
  private var wanted = false
  private var clients: [Int: Client] = [:]
  private var nextSocket = 1

  public func definition() -> ModuleDefinition {
    Name("FloonPreview")
    Events("onAccept", "onData", "onEnd", "onClose")

    AsyncFunction("start") { (promise: Promise) in
      self.queue.async { self.start(promise) }
    }

    // Whether this phone's web views can be routed: from iOS 17.
    Function("supported") { () -> Bool in
      if #available(iOS 17.0, *) { return true }
      return false
    }

    Function("stop") {
      self.queue.async { self.stop() }
    }

    AsyncFunction("route") { (port: Int, hosts: [String], key: String) async -> Bool in
      guard #available(iOS 17.0, *), let port = NWEndpoint.Port(rawValue: UInt16(port)) else { return false }
      var proxy = ProxyConfiguration(httpCONNECTProxy: .hostPort(host: "127.0.0.1", port: port))
      // The key floon serves this browser by: no other app on the phone has it.
      proxy.applyCredential(username: "floon", password: key)
      // Never around it: `localhost` would be the phone itself.
      proxy.allowFailover = false
      // Only the project's hosts go to floon, the rest of the web as ever.
      // Domains match with their subdomains: `localhost` takes `shop.localhost`
      // too, and addresses go without brackets.
      proxy.matchDomains = Array(Set(hosts.map(Self.domain)))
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

    // Back from the background, where iOS may have taken the port: listen there again.
    OnAppEntersForeground {
      self.queue.async { self.listenAgain() }
    }

    OnDestroy {
      self.queue.async { self.stop() }
      if #available(iOS 17.0, *) {
        DispatchQueue.main.async { WKWebsiteDataStore.default().proxyConfigurations = [] }
      }
    }
  }

  /// A host as WebKit's proxy configurations match it.
  private static func domain(_ host: String) -> String {
    var domain = host
    if domain.hasPrefix("*.") { domain.removeFirst(2) }
    if domain.hasPrefix("[") && domain.hasSuffix("]") { domain = String(domain.dropFirst().dropLast()) }
    return domain
  }

  private func start(_ promise: Promise) {
    wanted = true
    if let port, listener != nil {
      return promise.resolve(Int(port))
    }
    waiting.append(promise)
    // Already on its way: it answers them all.
    if listener == nil { listen(on: port.flatMap { NWEndpoint.Port(rawValue: $0) } ?? .any) }
  }

  /// Listens on `at`: the port it had, if it had one, as the web views are routed there.
  private func listen(on at: NWEndpoint.Port) {
    do {
      let parameters = NWParameters.tcp
      // Only the phone itself reaches it.
      parameters.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: at)
      parameters.allowLocalEndpointReuse = true
      let listener = try NWListener(using: parameters)
      listener.newConnectionHandler = { [weak self] connection in self?.accept(connection) }
      listener.stateUpdateHandler = { [weak self, weak listener] state in
        guard let self, let listener, self.listener === listener else { return }
        switch state {
        case .ready:
          self.port = listener.port?.rawValue
          self.settle(.success(Int(listener.port?.rawValue ?? 0)))
        case .failed(let error):
          // iOS took the port, as it may while the app is away: back in front, it listens again.
          listener.cancel()
          self.listener = nil
          self.settle(.failure(error))
        case .cancelled:
          self.listener = nil
        default:
          break
        }
      }
      self.listener = listener
      listener.start(queue: queue)
    } catch {
      settle(.failure(error))
    }
  }

  private func listenAgain() {
    guard wanted, listener == nil, let port, let at = NWEndpoint.Port(rawValue: port) else { return }
    listen(on: at)
  }

  /// Answers everyone waiting for it to listen, once.
  private func settle(_ result: Result<Int, Error>) {
    let promises = waiting
    waiting = []
    for promise in promises {
      switch result {
      case .success(let port): promise.resolve(port)
      case .failure(let error): promise.reject("ERR_PROXY", "The proxy could not listen: \(error)")
      }
    }
  }

  private func stop() {
    wanted = false
    listener?.cancel()
    listener = nil
    port = nil
    settle(.failure(CancellationError()))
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
      guard !done else { return }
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
