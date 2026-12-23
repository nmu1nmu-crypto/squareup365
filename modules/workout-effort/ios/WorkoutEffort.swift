import HealthKit

@available(iOS 18.0, *)
enum WorkoutEffort {
  private static let store = HKHealthStore()

  /// Sets the 1 to 10 effort score of a workout this app saved, replacing any earlier one.
  static func save(workoutId: String, score: Double?) async throws -> Bool {
    let type = HKQuantityType(.workoutEffortScore)
    guard HKHealthStore.isHealthDataAvailable(), store.authorizationStatus(for: type) == .sharingAuthorized else {
      return false
    }
    // Workouts and scores both carry the app's own workout id.
    let tagged = HKQuery.predicateForObjects(withMetadataKey: HKMetadataKeyExternalUUID, operatorType: .equalTo, value: workoutId)
    let workouts = HKSampleQueryDescriptor(predicates: [.workout(tagged)], sortDescriptors: [], limit: 1)
    guard let workout = try await workouts.result(for: store).first else {
      return false
    }

    let scores = HKSampleQueryDescriptor(predicates: [.quantitySample(type: type, predicate: tagged)], sortDescriptors: [])
    let old = try await scores.result(for: store)
    if !old.isEmpty {
      try await store.delete(old)
    }
    guard let score else {
      return true
    }
    let sample = HKQuantitySample(
      type: type,
      quantity: HKQuantity(unit: .appleEffortScore(), doubleValue: score),
      start: workout.startDate,
      end: workout.endDate,
      metadata: [HKMetadataKeyExternalUUID: workoutId]
    )
    return try await store.relateWorkoutEffortSample(sample, with: workout, activity: nil)
  }
}
