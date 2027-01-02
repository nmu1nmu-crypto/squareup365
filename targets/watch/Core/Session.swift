import Foundation

/// What is said during a rest. The phone's half is src/lib/rest-lines.ts, and the recordings are in targets/watch/voice.
enum RestLine: String, CaseIterable {
  case ten, next

  /// How long before the end of the rest, in milliseconds.
  var before: Double { self == .ten ? 10_000 : 1000 }
}

/// A workout in progress. It holds everything needed to carry on after the watch restarts, and is saved after every change.
/// Nothing here reads the clock: each step is told the time, in milliseconds, so it can be tested.
struct Session: Codable, Equatable {
  struct Rest: Codable, Equatable {
    var from: Double
    var until: Double
    /// The set just finished, so it can be taken back.
    var exercise: Int
    var set: Int
  }

  /// The longest a timed set can be, as on the phone.
  static let longestHold = 900, longestCardio = 10_800

  var workout: Workout
  /// Everything the screens need to know about its exercises, so a new plan can't change a workout that's under way.
  var exercises: [String: Exercise]
  var at = 0
  var rest: Rest?
  /// When the clock of a timed set was started.
  var holdFrom: Double?
  var pausedAt: Double?
  var pausedMs = 0.0
  /// Trains with one clock and no sets.
  var just = false
  var touchedAt: Double

  init(card: Plan.Card, plan: Plan, last: [String: [Workout.Entry.Set]] = [:], now: Double, id: () -> String = { UUID().uuidString.lowercased() }) {
    workout = Workout(
      id: id(), title: card.title, place: plan.place, startedAt: now, finishedAt: nil,
      exercises: card.items.map { item in
        // Newer than the plan when the phone hasn't been near since the last workout.
        let newer = last[item.e] ?? []
        let sets = item.sets.enumerated().map { n, s in
          newer.isEmpty
            ? Workout.Entry.Set(id: id(), kg: s.kg, reps: s.reps, oldKg: s.old == true, oldReps: s.old == true)
            : Workout.Entry.Set(id: id(), kg: newer[min(n, newer.count - 1)].kg, reps: newer[min(n, newer.count - 1)].reps, oldKg: true, oldReps: true)
        }
        return Workout.Entry(exerciseId: item.e, targetReps: item.target, sets: sets, group: item.group)
      },
      routineId: card.routineId, restSeconds: card.rest
    )
    exercises = plan.exercises.filter { key, _ in card.items.contains { $0.e == key } }
    just = plan.just
    touchedAt = now
    at = Superset.next(workout.exercises, at: 0) ?? 0
  }

  // MARK: - Reading it

  var entry: Workout.Entry { workout.exercises[at] }
  var exercise: Exercise { about(at) }
  func about(_ index: Int) -> Exercise { exercises[workout.exercises[index].exerciseId] ?? .unknown }

  /// The set to do now, or the last one when all are done.
  var setIndex: Int { entry.next ?? entry.sets.count - 1 }
  var set: Workout.Entry.Set { entry.sets[setIndex] }
  var allDone: Bool { workout.exercises.allSatisfy { $0.next == nil } }
  var inSuperset: Bool { Superset.run(workout.exercises, at: at).count > 1 }
  /// The rest screen shows the picture and name when the exercise changes.
  var bringsNew: Bool { rest.map { $0.exercise != at && !Superset.run(workout.exercises, at: $0.exercise).contains(at) } ?? false }

  /// The partner that comes straight after this set, in the middle of a superset's round.
  var straightAfter: Int? {
    guard inSuperset, entry.next != nil else { return nil }
    var list = workout.exercises
    list[at].sets[setIndex].done = true
    return Superset.endsRound(list, at: at) ? nil : Superset.next(list, at: at)
  }

  /// How long the workout has run, without the pauses.
  func elapsed(_ now: Double) -> Double { max(0, (pausedAt ?? now) - workout.startedAt - pausedMs) }
  func restLeft(_ now: Double) -> Double { rest.map { max(0, $0.until - (pausedAt ?? now)) } ?? 0 }

  /// What the clock of a timed set runs to, in seconds. With two sides it runs through both.
  var holdTarget: Int { self.set.reps * (exercise.sides == true ? 2 : 1) }
  /// Seconds on the clock of a timed set.
  func held(_ now: Double) -> Double { holdFrom.map { max(0, (pausedAt ?? now) - $0) / 1000 } ?? 0 }

  /// Where the clocks reach their end, for the screens and the buzz.
  var due: Double? {
    guard pausedAt == nil else { return nil }
    if let holdFrom { return holdFrom + Double(holdTarget) * 1000 }
    return rest?.until
  }
  /// What is still to be said in this rest, and when. One that starts too short for a line leaves it out.
  func lines(_ now: Double) -> [(line: RestLine, at: Double)] {
    guard pausedAt == nil, let rest else { return [] }
    return RestLine.allCases.map { ($0, rest.until - $0.before) }.filter { $0.at >= now }
  }
  /// Time to swap sides, half way through a timed set with two of them.
  var swapsAt: Double? {
    guard pausedAt == nil, let holdFrom, exercise.sides == true else { return nil }
    return holdFrom + Double(set.reps) * 1000
  }

  // MARK: - Doing it

  mutating func startHold(_ now: Double) {
    guard exercise.timed != nil, entry.next != nil, pausedAt == nil else { return }
    rest = nil
    holdFrom = now
    touchedAt = now
  }

  /// Finishes the set in view. True means the whole workout is done.
  @discardableResult
  mutating func finishSet(_ now: Double) -> Bool {
    guard let n = entry.next else { return allDone }
    let x = at
    if let timed = exercise.timed, holdFrom != nil {
      let seconds = held(now) / (exercise.sides == true ? 2 : 1)
      let done = min(timed == .hold ? Session.longestHold : Session.longestCardio, max(1, Int(seconds.rounded())))
      // Reaching the target is the target, not a second more or less.
      if abs(done - workout.exercises[x].sets[n].reps) > 1 { workout.exercises[x].sets[n].reps = done }
    }
    workout.exercises[x].sets[n].done = true
    workout.exercises[x].sets[n].oldKg = false
    workout.exercises[x].sets[n].oldReps = false
    holdFrom = nil
    rest = nil
    touchedAt = now
    let list = workout.exercises
    let straightOn = !Superset.endsRound(list, at: x)
    if let mate = Superset.next(list, at: x) {
      at = mate
    } else if let open = list.firstIndex(where: { $0.next != nil }) {
      at = Superset.next(list, at: open) ?? open
    } else {
      return true
    }
    if !straightOn { rest = Rest(from: now, until: now + Double(workout.restSeconds ?? 90) * 1000, exercise: x, set: n) }
    return false
  }

  /// Takes back the set just finished.
  mutating func undo(_ now: Double) {
    guard let was = rest else { return }
    workout.exercises[was.exercise].sets[was.set].done = false
    at = was.exercise
    rest = nil
    touchedAt = now
  }

  /// Makes this rest longer, or shorter with a minus. Taking off more than is left ends it.
  mutating func adjustRest(_ seconds: Int, _ now: Double) {
    guard var r = rest else { return }
    touchedAt = now
    r.until += Double(seconds) * 1000
    rest = r.until <= (pausedAt ?? now) ? nil : r
  }

  mutating func endRest(_ now: Double) {
    rest = nil
    touchedAt = now
  }

  mutating func jump(to index: Int, _ now: Double) {
    guard workout.exercises.indices.contains(index), workout.exercises[index].next != nil else { return }
    at = index
    rest = nil
    holdFrom = nil
    touchedAt = now
  }

  /// A new weight carries on to the sets still to do, unless they were given their own.
  mutating func setWeight(_ kg: Double, _ now: Double) {
    guard let n = entry.next else { return }
    let was = workout.exercises[at].sets[n].kg
    for i in n..<entry.sets.count where i == n || (!entry.sets[i].done && entry.sets[i].kg == was) {
      workout.exercises[at].sets[i].kg = min(1000, max(0, kg))
      workout.exercises[at].sets[i].oldKg = false
    }
    touchedAt = now
  }

  mutating func setReps(_ reps: Int, _ now: Double) {
    guard let n = entry.next else { return }
    workout.exercises[at].sets[n].reps = min(exercise.timed == .cardio ? Session.longestCardio : exercise.timed == .hold ? Session.longestHold : 200, max(1, reps))
    workout.exercises[at].sets[n].oldReps = false
    touchedAt = now
  }

  /// Ticks a whole exercise, when training with one clock.
  mutating func tick(_ index: Int, _ now: Double) {
    let done = workout.exercises[index].next != nil
    for i in workout.exercises[index].sets.indices { workout.exercises[index].sets[i].done = done }
    touchedAt = now
  }

  mutating func pause(_ now: Double) {
    if pausedAt == nil { pausedAt = now }
    touchedAt = now
  }

  /// The clocks that were running carry on where they stood.
  mutating func resume(_ now: Double) {
    guard let from = pausedAt else { return }
    let gone = max(0, now - from)
    pausedMs += gone
    rest?.until += gone
    rest?.from += gone
    holdFrom = holdFrom.map { $0 + gone }
    pausedAt = nil
    touchedAt = now
  }

  // MARK: - Ending it

  enum Keep { case done, all, time }

  /// The workout for History, by the phone's rules. Nil when there is nothing to keep.
  func finished(_ keep: Keep, _ now: Double) -> Workout? {
    var w = workout
    switch keep {
    case .time: w.exercises = []
    case .all: w.exercises = w.exercises.map { e in var e = e; for i in e.sets.indices { e.sets[i].done = true }; return e }
    // Unfinished sets stay in exercises that were started: a missed set is how progression knows to hold.
    case .done: w.exercises = w.exercises.filter { $0.done > 0 }
    }
    if keep != .time, w.exercises.isEmpty { return nil }
    let paused = pausedMs + (pausedAt.map { max(0, now - $0) } ?? 0)
    w.finishedAt = now
    w.pausedMs = paused >= 1000 ? paused.rounded() : nil
    return w
  }

  /// What to keep of a workout left behind hours ago: whatever was done by the last time it was touched.
  func leftBehind() -> Workout? {
    var s = self
    // The clock of a timed set that was paused stands still, so that time was really done.
    if s.holdFrom != nil, s.pausedAt != nil { s.finishSet(touchedAt) }
    return s.finished(.done, touchedAt) ?? s.finished(.time, touchedAt)
  }

  /// Nobody has touched it for this long, with nothing counting down.
  static let idle = 20.0 * 60_000
  func isIdle(_ now: Double) -> Bool {
    pausedAt == nil && now - max(touchedAt, due ?? 0) >= Session.idle && !(just || (holdFrom != nil && exercise.timed == .cardio))
  }
}

/// The last sets done of each exercise in workouts the phone hasn't had yet, newest first.
func lastSets(_ done: [Workout]) -> [String: [Workout.Entry.Set]] {
  var out: [String: [Workout.Entry.Set]] = [:]
  for w in done.sorted(by: { ($0.finishedAt ?? 0) > ($1.finishedAt ?? 0) }) {
    for e in w.exercises where out[e.exerciseId] == nil && e.done > 0 { out[e.exerciseId] = e.sets.filter(\.done) }
  }
  return out
}
