import ExpoModulesCore

/// The shortcuts themselves are listed in app.json, under UIApplicationShortcutItems.
public class AppShortcutModule: Module {
  public func definition() -> ModuleDefinition {
    Name("AppShortcut")

    Events("onArrive")

    OnStartObserving {
      AppShortcutDelegate.onArrive = { [weak self] in
        self?.sendEvent("onArrive", [:])
      }
    }

    OnStopObserving {
      AppShortcutDelegate.onArrive = nil
    }

    // Hands over the shortcut once, so it can't run twice.
    AsyncFunction("take") { () -> String? in
      let shortcut = AppShortcutDelegate.waiting
      AppShortcutDelegate.waiting = nil
      return shortcut
    }.runOnQueue(.main)
  }
}
