import SwiftUI
import WatchKit

@main
struct SquareUpWatchApp: App {
  @WKApplicationDelegateAdaptor(AppDelegate.self) private var delegate
  @Environment(\.scenePhase) private var phase

  var body: some Scene {
    WindowGroup {
      RootView()
        .environment(Trainer.shared)
        .environment(Trainer.shared.health)
    }
    .onChange(of: phase) { _, now in
      if now == .active { Trainer.shared.opened() }
    }
  }
}

final class AppDelegate: NSObject, WKApplicationDelegate {
  func applicationDidFinishLaunching() {
    Trainer.shared.launch()
  }

  /// The app stopped in the middle of a workout and watchOS opened it again.
  func handleActiveWorkoutRecovery() {
    Trainer.shared.recover()
  }
}
