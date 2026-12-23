import ExpoModulesCore

/// Apple only accepts an effort score that is tied to a workout, and @kingstinct/react-native-healthkit can't do that yet.
public class WorkoutEffortModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WorkoutEffort")

    // A nil score takes the rating back out. False means there was nothing to rate or no permission.
    AsyncFunction("save") { (workoutId: String, score: Double?) async throws -> Bool in
      guard #available(iOS 18.0, *) else {
        return false
      }
      return try await WorkoutEffort.save(workoutId: workoutId, score: score)
    }
  }
}
