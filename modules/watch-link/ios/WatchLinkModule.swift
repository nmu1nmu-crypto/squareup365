import ExpoModulesCore

public class WatchLinkModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WatchLink")

    Events("onChange", "onReach")

    OnStartObserving {
      WatchLink.shared.onChange = { [weak self] in
        self?.sendEvent("onChange", [:])
      }
      WatchLink.shared.onReach = { [weak self] in
        self?.sendEvent("onReach", [:])
      }
    }

    OnStopObserving {
      WatchLink.shared.onChange = nil
      WatchLink.shared.onReach = nil
    }

    AsyncFunction("state") { () -> [String: Bool] in WatchLink.shared.state }
    AsyncFunction("live") { () -> String? in WatchLink.shared.live }
    AsyncFunction("follow") { () in WatchLink.shared.follow() }
    AsyncFunction("inbox") { () -> [[String: String]] in WatchLink.shared.inbox() }
    AsyncFunction("clear") { (files: [String]) in WatchLink.shared.clear(files) }
    AsyncFunction("send") { (plan: String) -> Bool in WatchLink.shared.send(plan) }
  }
}
