import Foundation

/// What the phone shows while the workout runs here: which exercise, and how many sets are done.
/// Goes out again only when one of these changes, so turning the crown sends nothing.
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
  }
}
