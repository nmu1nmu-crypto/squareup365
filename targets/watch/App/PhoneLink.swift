import Foundation
import WatchConnectivity

/// The watch's end of the line to the phone. The other end is modules/watch-link/ios/WatchLink.swift.
@MainActor
final class PhoneLink: NSObject {
  var onPlan: ((Data) -> Void)?
  var onReady: (() -> Void)?
  private var lastLive: Data?
  private var soon: Task<Void, Never>?
  /// The phone app is open until about then, so it hears of every set at once.
  private var watchedUntil = Date.distantPast

  private var ready: WCSession? { WCSession.default.activationState == .activated ? WCSession.default : nil }

  func start() {
    WCSession.default.delegate = self
    WCSession.default.activate()
  }

  /// watchOS keeps it until the phone is in reach, even if the app is closed.
  func send(_ workout: Workout) {
    guard let ready, let data = try? JSONEncoder().encode(workout) else { return }
    guard !ready.outstandingUserInfoTransfers.contains(where: { $0.userInfo["workout"] as? Data == data }) else { return }
    ready.transferUserInfo(["id": workout.id, "workout": data])
  }

  /// Says what the watch is doing. Turning the crown changes a weight many times a second, so it waits for a still moment.
  func live(_ now: Live?) {
    soon?.cancel()
    guard let now else { return say(nil) }
    soon = Task { [weak self] in
      try? await Task.sleep(for: .milliseconds(400))
      if !Task.isCancelled { self?.say(now) }
    }
  }

  private func say(_ now: Live?) {
    let encoder = JSONEncoder()
    encoder.outputFormatting = .sortedKeys
    let data = now.flatMap { try? encoder.encode($0) } ?? Data("null".utf8)
    guard let ready, data != lastLive else { return }
    // Kept for the phone, which gets the newest one when iOS sees fit. A message is there at once, but wakes the phone
    // app, so those only go out while someone has it open.
    let note: [String: Any] = ["live": data, "stamp": Date().timeIntervalSince1970]
    if (try? ready.updateApplicationContext(note)) != nil { lastLive = data }
    if Date() < watchedUntil { tell(note) }
  }

  private func tell(_ note: [String: Any]) {
    guard let ready, ready.isReachable else { return }
    ready.sendMessage(note, replyHandler: nil, errorHandler: { _ in })
  }

  private func opened() {
    watchedUntil = Date().addingTimeInterval(20 * 60)
    onReady?()
    if let lastLive { tell(["live": lastLive, "stamp": Date().timeIntervalSince1970]) }
  }

  /// Wakes the phone app, which then sends the routines.
  func ask() {
    guard let ready, ready.isReachable else { return }
    ready.sendMessage(["want": "plan"], replyHandler: nil, errorHandler: { _ in })
  }

  private nonisolated func read(_ context: [String: Any]) {
    guard let squeezed = context["plan"] as? Data, let data = try? (squeezed as NSData).decompressed(using: .zlib) as Data else { return }
    Task { @MainActor in self.onPlan?(data) }
  }
}

extension PhoneLink: WCSessionDelegate {
  nonisolated func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
    guard activationState == .activated else { return }
    // The newest plan may have come while the app was closed.
    read(session.receivedApplicationContext)
    Task { @MainActor in self.onReady?() }
  }

  nonisolated func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
    read(applicationContext)
  }

  /// The phone app was opened, or is still open.
  nonisolated func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
    guard message["want"] as? String == "live" else { return }
    Task { @MainActor in self.opened() }
  }

  nonisolated func sessionReachabilityDidChange(_ session: WCSession) {
    Task { @MainActor in self.onReady?() }
  }
}
