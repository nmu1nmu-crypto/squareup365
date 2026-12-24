Pod::Spec.new do |s|
  s.name           = 'AppShortcut'
  s.version        = '1.0.0'
  s.summary        = 'Tells the app which Home Screen shortcut opened it'
  s.license        = 'MIT'
  s.author         = 'SquareUpGym'
  s.homepage       = 'https://github.com/nmu1nmu-crypto/squareup365'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/nmu1nmu-crypto/squareup365.git' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files   = '**/*.swift'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
