import XCTest

/// Presses the real buttons on a simulated watch. scripts/watch-taps.rb adds this to the Xcode project on GitHub.
final class TapTests: XCTestCase {
  override func setUp() { continueAfterFailure = false }

  private func open(_ screen: String) -> XCUIApplication {
    let app = XCUIApplication()
    app.launchEnvironment = ["SCREEN": screen]
    app.launch()
    return app
  }

  private func press(_ app: XCUIApplication, _ label: String) {
    let button = app.buttons[label].firstMatch
    XCTAssert(button.waitForExistence(timeout: 30), "No \(label) button. On screen: \(app.debugDescription)")
    print("\(label) at \(button.frame), can be pressed: \(button.isHittable), screen \(app.frame)")
    button.tap()
  }

  private func sees(_ app: XCUIApplication, button label: String) {
    XCTAssert(app.buttons[label].firstMatch.waitForExistence(timeout: 15), "No \(label) button after the press. On screen: \(app.debugDescription)")
  }

  /// On the page to the left of the set.
  func testPauseBesideEnd() {
    let app = open("body")
    press(app, "Pause")
    press(app, "Resume")
    sees(app, button: "Done")
  }

  /// In the corner of the set itself.
  func testPauseOnTheSet() {
    let app = open("set")
    press(app, "Pause")
    press(app, "Resume")
    sees(app, button: "Done")
  }

  func testPauseInJustTrain() {
    let app = open("just")
    press(app, "Pause")
    press(app, "Resume")
    sees(app, button: "Pause")
  }

  /// The way a person gets there: swipe right from the set, then press.
  func testSwipeToPause() {
    let app = open("set")
    sees(app, button: "Done")
    app.swipeRight()
    sees(app, button: "End")
    press(app, "Pause")
    press(app, "Resume")
    sees(app, button: "Done")
  }
}
