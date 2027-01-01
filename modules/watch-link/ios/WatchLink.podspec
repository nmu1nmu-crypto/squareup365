Pod::Spec.new do |s|
  s.name           = 'WatchLink'
  s.version        = '1.0.0'
  s.summary        = 'Sends routines to the Apple Watch app and brings finished workouts back'
  s.license        = 'MIT'
  s.author         = 'SquareUpGym'
  s.homepage       = 'https://github.com/nmu1nmu-crypto/squareup365'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/nmu1nmu-crypto/squareup365.git' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'WatchConnectivity'
  s.source_files   = '**/*.swift'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
