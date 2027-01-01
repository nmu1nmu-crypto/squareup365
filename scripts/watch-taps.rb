# Adds the tap tests (tests/watch-taps) to the Xcode project that prebuild makes: bundle exec ruby scripts/watch-taps.rb
require "xcodeproj"

project = Xcodeproj::Project.open("ios/SquareUp365.xcodeproj")
app = project.targets.find { |t| t.name == "SquareUpWatch" } or abort "No watch app in the project"
tests = project.new_target(:ui_test_bundle, "WatchTaps", :watchos, "26.0", nil, :swift)
tests.source_build_phase.add_file_reference(project.new_file("../tests/watch-taps/TapTests.swift"))
tests.add_dependency(app)
tests.build_configurations.each do |c|
  c.build_settings.merge!(
    "PRODUCT_BUNDLE_IDENTIFIER" => "com.squareup365.app.watchkitapp.taps", "PRODUCT_NAME" => "WatchTaps", "TEST_TARGET_NAME" => "SquareUpWatch",
    "GENERATE_INFOPLIST_FILE" => "YES", "SWIFT_VERSION" => "5.0", "SDKROOT" => "watchos", "TARGETED_DEVICE_FAMILY" => "4", "CODE_SIGNING_ALLOWED" => "NO")
end
project.save

scheme = Xcodeproj::XCScheme.new
scheme.configure_with_targets(app, tests)
scheme.save_as(project.path, "WatchTaps")
