import AppIntents

/// Lets the Action button on an Apple Watch Ultra start the next workout, and then stand in for the big button on screen.
enum WorkoutChoice: String, AppEnum {
  case next

  static let typeDisplayRepresentation: TypeDisplayRepresentation = "Workout"
  static let caseDisplayRepresentations: [WorkoutChoice: DisplayRepresentation] = [.next: DisplayRepresentation(title: "Next workout", subtitle: "What’s up next in your plan")]
}

@MainActor
enum ActionButton {
  private static var last = 0.0

  /// watchOS runs "start" with no workout of Apple's going, and "next step" with one. Both mean the same here,
  /// so the button also works for someone who said no to Apple Health.
  static func press() {
    let trainer = Trainer.shared, opened = !trainer.launched
    trainer.launch()
    // Opened in the middle of a workout: show where it was, and change nothing unseen.
    if opened, trainer.session != nil { return }
    // Two quick presses are one, or the second would skip the rest that the first one started.
    guard Trainer.now - last > 800 else { return }
    last = Trainer.now
    trainer.press()
  }
}

struct StartNextWorkout: StartWorkoutIntent {
  static let title: LocalizedStringResource = "Start Next Workout"
  static var suggestedWorkouts: [StartNextWorkout] { [StartNextWorkout()] }

  @Parameter(title: "Workout") var workoutStyle: WorkoutChoice

  init() { workoutStyle = .next }

  var displayRepresentation: DisplayRepresentation { DisplayRepresentation(title: "Next workout", subtitle: "What’s up next in your plan") }

  func perform() async throws -> some IntentResult {
    await ActionButton.press()
    // watchOS wants the workout running before this returns. The first time, Apple Health still has to ask, and can't until it has returned.
    for _ in 0..<20 {
      if await MainActor.run(body: { Trainer.shared.session == nil || Trainer.shared.health.running }) { break }
      try? await Task.sleep(for: .milliseconds(200))
    }
    return .result()
  }
}

struct NextStep: AppIntent {
  static let title: LocalizedStringResource = "Set done, or skip the rest"

  func perform() async throws -> some IntentResult {
    await ActionButton.press()
    return .result()
  }

  /// Makes it what the Action button does for the rest of this workout.
  static func offer() {
    Task { _ = try? await StartNextWorkout().donate(result: .result(actionButtonIntent: NextStep())) }
  }
}

struct PauseWorkout: PauseWorkoutIntent {
  static let title: LocalizedStringResource = "Pause workout"

  func perform() async throws -> some IntentResult {
    await MainActor.run { Trainer.shared.pause() }
    return .result()
  }
}

struct ResumeWorkout: ResumeWorkoutIntent {
  static let title: LocalizedStringResource = "Resume workout"

  func perform() async throws -> some IntentResult {
    await MainActor.run { Trainer.shared.resume() }
    return .result()
  }
}
