/** The Apple Watch app. Written in SwiftUI, because React Native doesn't run on a watch. */
/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: 'watch',
  name: 'SquareUpWatch',
  displayName: 'squareUpGym',
  bundleIdentifier: '.watchkitapp',
  deploymentTarget: '26.0',
  icon: '../../assets/icon.png',
  frameworks: ['SwiftUI', 'HealthKit', 'WatchConnectivity', 'UserNotifications', 'AVFoundation'],
  entitlements: { 'com.apple.developer.healthkit': true },
};
