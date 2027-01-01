import ExpoModulesCore
import UIKit

/// iOS can open the app in the background to hand over a workout, so listening starts with the app and not with JavaScript.
public class WatchLinkDelegate: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    WatchLink.shared.start()
    return true
  }
}
