import AppIntents

/// Lets the Action button on an Apple Watch Ultra start the next workout, and then stand in for the big button on screen.
enum WorkoutChoice: String, AppEnum {
  case next

  static let typeDisplayRepresentation: TypeDisplayRepresentation = "Workout"
  static let caseDisplayRepresentations: [WorkoutChoice: DisplayRepresentation] = [.next: DisplayRepresentation(title: "Next workout", subtitle: "What’s up next in your plan")]
}

struct StartNextWorkout: StartWorkoutIntent {
  static let title: LocalizedStringResource = "Start next workout"
  static var suggestedWorkouts: [StartNextWorkout] { [StartNextWorkout()] }

  @Parameter(title: "Workout") var workoutStyle: WorkoutChoice

  init() { workoutStyle = .next }

  var displayRepresentation: DisplayRepresentation { DisplayRepresentation(title: "Next workout", subtitle: "What’s up next in your plan") }

  func perform() async throws -> some IntentResult {
    await MainActor.run {
      Trainer.shared.launch()
      Trainer.shared.startNext()
    }
    return .result()
  }
}

struct NextStep: AppIntent {
  static let title: LocalizedStringResource = "Set done, or skip the rest"

  func perform() async throws -> some IntentResult {
    await MainActor.run { Trainer.shared.mainAction() }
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
