import Foundation
import WatchConnectivity

/// The phone's end of the line to the watch app. The other end is targets/watch/App/PhoneLink.swift.
final class WatchLink: NSObject, WCSessionDelegate {
  static let shared = WatchLink()

  var onChange: (() -> Void)?
  var onReach: (() -> Void)?
  private let lock = NSLock()
  /// The newest plan, kept until the session is ready to take it.
  private var waiting: Data?
  /// What the watch said last in a message, which is quicker than the context it also keeps up to date.
  private var heard: (live: Data, stamp: Double)?

  private var session: WCSession? { WCSession.isSupported() ? WCSession.default : nil }

  func start() {
    guard let session, session.delegate == nil else { return }
    session.delegate = self
    session.activate()
  }

  var state: [String: Bool] {
    guard let session, session.activationState == .activated else { return ["paired": false, "installed": false] }
    return ["paired": session.isPaired, "installed": session.isPaired && session.isWatchAppInstalled]
  }

  /// What the watch last said it was doing, as JSON.
  var live: String? {
    let kept = session?.receivedApplicationContext
    let message = lock.withLock { heard }
    let data = (message?.stamp ?? 0) > (kept?["stamp"] as? Double ?? 0) ? message?.live : kept?["live"] as? Data
    return data.flatMap { String(data: $0, encoding: .utf8) }
  }

  /// Asks the watch to send every set as it's done, while this app is open.
  func follow() {
    guard let session, session.activationState == .activated, session.isReachable else { return }
    session.sendMessage(["want": "live"], replyHandler: nil, errorHandler: { _ in })
  }

  /// Hands the newest plan to iOS, which delivers it when the watch is near. Only the latest one is kept.
  func send(_ plan: String) -> Bool {
    // Squeezed, because iOS limits how much can be sent and a long list of routines adds up.
    guard let data = try? (Data(plan.utf8) as NSData).compressed(using: .zlib) as Data else { return false }
    guard let session, session.activationState == .activated else {
      lock.withLock { waiting = data }
      return true
    }
    return push(data, to: session)
  }

  private func push(_ data: Data, to session: WCSession) -> Bool {
    do {
      try session.updateApplicationContext(["plan": data])
      return true
    } catch {
      return false
    }
  }

  // MARK: - Finished workouts, on disk until JavaScript has them

  private var folder: URL? {
    guard let base = try? FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true) else { return nil }
    let url = base.appendingPathComponent("watch-inbox", isDirectory: true)
    try? FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
    return url
  }

  func inbox() -> [[String: String]] {
    guard let folder, let names = try? FileManager.default.contentsOfDirectory(atPath: folder.path) else { return [] }
    // Oldest first, so a rating that came later is read after its workout.
    return names.sorted().compactMap { name in
      guard let json = try? String(contentsOf: folder.appendingPathComponent(name), encoding: .utf8) else { return nil }
      return ["file": name, "json": json]
    }
  }

  func clear(_ files: [String]) {
    guard let folder else { return }
    for name in files where !name.contains("/") {
      try? FileManager.default.removeItem(at: folder.appendingPathComponent(name))
    }
  }

  // MARK: - WCSessionDelegate

  func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
    if activationState == .activated, let data = lock.withLock({ () -> Data? in defer { waiting = nil }; return waiting }) {
      _ = push(data, to: session)
    }
    onChange?()
  }

  func sessionDidBecomeInactive(_ session: WCSession) {}
  /// Someone switched to another watch.
  func sessionDidDeactivate(_ session: WCSession) { session.activate() }
  func sessionWatchStateDidChange(_ session: WCSession) { onChange?() }
  func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) { onChange?() }

  func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
    guard let data = userInfo["workout"] as? Data, let folder else { return }
    let name = String(format: "%015.0f-%@.json", Date().timeIntervalSince1970 * 1000, UUID().uuidString)
    try? data.write(to: folder.appendingPathComponent(name), options: .atomic)
    onChange?()
  }

  /// The watch asks for the routines when it has none. This also wakes the app, which then sends them.
  func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
    if let live = message["live"] as? Data, let stamp = message["stamp"] as? Double {
      lock.withLock { if stamp >= (heard?.stamp ?? 0) { heard = (live, stamp) } }
    }
    onChange?()
  }

  /// The watch app came within reach, such as when a workout starts while this app is open.
  func sessionReachabilityDidChange(_ session: WCSession) { onReach?() }
}
