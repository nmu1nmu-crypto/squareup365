import Foundation
import WatchConnectivity

/// The watch's end of the line to the phone. The other end is modules/watch-link/ios/WatchLink.swift.
@MainActor
final class PhoneLink: NSObject {
  struct Live: Codable { var id: String, title: String, startedAt: Double }

  var onPlan: ((Data) -> Void)?
  var onReady: (() -> Void)?
  private var lastLive: Data?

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

  /// Says what the watch is doing, so the phone doesn't offer the same workout.
  func live(_ now: Live?) {
    let data = now.flatMap { try? JSONEncoder().encode($0) } ?? Data("null".utf8)
    guard let ready, data != lastLive else { return }
    if (try? ready.updateApplicationContext(["live": data])) != nil { lastLive = data }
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

  nonisolated func sessionReachabilityDidChange(_ session: WCSession) {
    Task { @MainActor in self.onReady?() }
  }
}
