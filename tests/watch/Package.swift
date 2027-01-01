// swift-tools-version: 6.0
import PackageDescription

// Tests the watch app's rules on their own, without a watch: cd tests/watch && swift test
let package = Package(
  name: "WatchCore",
  platforms: [.macOS(.v14)],
  targets: [
    .target(name: "WatchCore"),
    .testTarget(name: "WatchCoreTests", dependencies: ["WatchCore"], resources: [.copy("Fixtures")]),
  ],
  swiftLanguageModes: [.v5]
)
