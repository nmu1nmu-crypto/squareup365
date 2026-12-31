import Foundation

/// A workout as the phone keeps it (src/lib/types.ts), so it can go straight into History. Times are milliseconds since 1970.
struct Workout: Codable, Equatable, Identifiable {
  var id: String
  var title: String
  var place: String
  var startedAt: Double
  var finishedAt: Double?
  var exercises: [Entry]
  var routineId: String?
  var restSeconds: Int?
  var effort: Int?
  var pausedMs: Double?
  /// The watch has it in Apple Health, so the phone mustn't save it again.
  var inHealth: Bool?

  struct Entry: Codable, Equatable {
    var exerciseId: String
    var targetReps: Int
    var sets: [Entry.Set]
    var group: Int?

    struct Set: Codable, Equatable {
      var id: String
      var kg: Double
      /// Seconds when the exercise is timed.
      var reps: Int
      var done = false
      /// Still last time's number, so it's shown in grey.
      var oldKg = false
      var oldReps = false

      enum CodingKeys: String, CodingKey { case id, kg, reps, done, oldKg, oldReps }
    }

    var done: Int { sets.count(where: \.done) }
    var next: Int? { sets.firstIndex { !$0.done } }
  }

  var doneSets: Int { exercises.reduce(0) { $0 + $1.done } }
  var allSets: Int { exercises.reduce(0) { $0 + $1.sets.count } }
}

/// Supersets: neighbours that share a `group` are done back to back, with one rest after the round. The same rules as src/lib/superset.ts.
enum Superset {
  static func run(_ list: [Workout.Entry], at index: Int) -> [Int] {
    guard list.indices.contains(index), let group = list[index].group, group != 0 else { return [index] }
    var from = index, to = index
    while from > 0, list[from - 1].group == group { from -= 1 }
    while to + 1 < list.count, list[to + 1].group == group { to += 1 }
    return Array(from...to)
  }

  /// Whose set comes next: the first one that is furthest behind. Nil when all are finished.
  static func next(_ list: [Workout.Entry], at index: Int) -> Int? {
    guard list.indices.contains(index) else { return nil }
    let left = run(list, at: index).filter { list[$0].next != nil }
    guard let first = left.first else { return nil }
    return left.dropFirst().reduce(first) { list[$1].done < list[$0].done ? $1 : $0 }
  }

  static func endsRound(_ list: [Workout.Entry], at index: Int) -> Bool {
    guard let next = next(list, at: index) else { return true }
    return list[next].done >= list[index].done
  }
}
