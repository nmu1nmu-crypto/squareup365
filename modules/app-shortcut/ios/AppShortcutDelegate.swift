import ExpoModulesCore
import UIKit

/// Expo forwards the shortcut here both when it opens the app and when the app was already running.
public class AppShortcutDelegate: ExpoAppDelegateSubscriber {
  /// Kept until the app asks for it, because on a cold start the shortcut arrives before any JavaScript has run.
  static var waiting: String?
  static var onArrive: (() -> Void)?

  public func application(
    _ application: UIApplication,
    performActionFor shortcutItem: UIApplicationShortcutItem,
    completionHandler: @escaping (Bool) -> Void
  ) {
    AppShortcutDelegate.waiting = shortcutItem.type
    AppShortcutDelegate.onArrive?()
    completionHandler(true)
  }
}
