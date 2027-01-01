import Foundation

/// What the phone shows while the workout runs here, and all it needs to carry the workout on if someone picks the
/// phone instead (`Receipt.taken`).
struct Live: Codable, Equatable {
  struct Row: Codable, Equatable { var e: String, done: Int, of: Int }

  var id: String
  var title: String
  var startedAt: Double
  var pausedMs: Double
  var pausedAt: Double?
  var resting: Bool
  var just: Bool
  /// The exercise it's on. None in Just train, where there is no order.
  var at: Int?
  var rows: [Row]
  var workout: Workout
  /// When the clock of the timed set under way was started.
  var holdFrom: Double?
  var restFrom: Double?
  var restUntil: Double?

  init(_ s: Session) {
    id = s.workout.id
    title = s.workout.title
    startedAt = s.workout.startedAt
    pausedMs = s.pausedMs
    pausedAt = s.pausedAt
    just = s.just
    resting = s.rest != nil && !s.just
    at = s.just ? nil : s.at
    rows = s.workout.exercises.map { Row(e: $0.exerciseId, done: $0.done, of: $0.sets.count) }
    workout = s.workout
    holdFrom = s.holdFrom
    restFrom = s.rest?.from
    restUntil = s.rest?.until
  }
}
