#if DEBUG
import Foundation

/// Puts one screen up with made-up numbers, for the pictures the checks take: SIMCTL_CHILD_SCREEN=rest xcrun simctl launch …
@MainActor
enum Demo {
  private static let environment = ProcessInfo.processInfo.environment
  private static let screen = environment["SCREEN"] ?? ""
  static var page: TrainingView.Page? { ["body": .body, "nozones": .body, "end": .body, "list": .list, "justlist": .list][screen] }
  static var adjusts: Bool { screen == "adjust" }
  static var ends: Bool { screen == "end" }

  static func show(on trainer: Trainer) -> Bool {
    guard !screen.isEmpty else { return false }
    var plan = sample
    plan.look = environment["LOOK"] == "picture" ? .picture : .numbers
    plan.theme = environment["THEME"] ?? "green"
    plan.just = screen.hasPrefix("just")
    if screen == "easier" { plan.easier = Plan.Easier(date: Trainer.day(Trainer.now), text: "4 h 50 min of sleep last night. Go lighter if you need to.") }
    if screen == "voice" { countOutLoud(trainer, plan); return true }
    if screen == "press" { pressThrough(trainer, plan) }
    if screen == "home" || screen == "easier" { trainer.pose(plan: plan, session: nil, stage: .home, saved: nil); return true }
    if screen == "empty" { trainer.pose(plan: nil, session: nil, stage: .home, saved: nil); return true }

    let now = Trainer.now
    var s = Session(card: plan.cards[0], plan: plan, now: now - 866_000)
    let sets: Int = switch screen {
    case "set", "adjust", "body", "nozones", "end", "list", "none": 1
    case "rest", "dim": 2
    case "next": 3
    case "superset": 3
    case "timed", "holding": 7
    case "cardio": 9
    default: 0
    }
    for _ in 0..<sets { s.finishSet(now - 42_000) }
    if !["rest", "dim", "next"].contains(screen) { s.endRest(now) }
    if screen == "holding" { s.startHold(now - 13_000) }
    if screen == "cardio" { s.startHold(now - 228_000) }
    if screen == "just" || screen == "justlist" { s.tick(0, now); s.tick(1, now) }
    s.touchedAt = now
    if screen != "none" {
      let line: [Double] = (0..<200).map { i in
        let x = Double(i)
        let slow = 26 * sin(x / 9), quick = 9 * sin(x / 3.7)
        return 112 + slow + quick + x / 14
      }
      trainer.health.pose(heart: 128, calories: 96, zone: screen == "nozones" ? nil : screen == "cardio" ? 3 : 2, average: 117, highest: 152, line: line)
    }
    if screen == "effort" || screen == "summary" {
      while !s.finishSet(now) { s.endRest(now) }
      trainer.pose(plan: plan, session: nil, stage: screen == "effort" ? .effort : .summary, saved: s.finished(.done, now))
    } else {
      trainer.pose(plan: plan, session: s, stage: .training, saved: nil)
    }
    return true
  }

  /// Runs a whole workout on nothing but the Action button, and says how it went (scripts/watch-screens.sh reads it).
  private static func pressThrough(_ trainer: Trainer, _ plan: Plan) -> Never {
    func check(_ right: Bool, _ what: String) {
      print("\(right ? "ok" : "WRONG"): \(what)")
      if !right { exit(1) }
    }
    trainer.pose(plan: plan, session: nil, stage: .home, saved: nil)
    trainer.press()
    check(trainer.session?.workout.title == plan.cards[0].title, "starts the next session")
    trainer.take(Data(#"{"v":99,"taken":"another one"}"#.utf8))
    check(trainer.session != nil, "carries on when the phone took over another workout")
    trainer.take(Data(#"{"v":99,"taken":"\#(trainer.session!.workout.id)"}"#.utf8))
    check(trainer.session == nil && trainer.stage == .home && trainer.outbox.isEmpty, "lets go of a workout that carries on on the phone")
    trainer.press()
    trainer.pause()
    trainer.press()
    check(trainer.session?.pausedAt == nil && trainer.session?.workout.doneSets == 0, "resumes, and logs nothing")
    var presses = 0
    while trainer.stage == .training, presses < 100 {
      trainer.press()
      presses += 1
    }
    check(trainer.stage == .effort && trainer.saved?.doneSets == 10, "logs all 10 sets in \(presses) presses, with rests skipped and holds started")
    trainer.press()
    check(trainer.stage == .summary, "goes on to the summary")
    trainer.press()
    check(trainer.stage == .home, "closes it")
    trainer.press()
    check(trainer.session?.workout.title == plan.cards[1].title, "starts the session after that")
    exit(0)
  }

  private static var heard: [String] = []
  static func said(_ line: RestLine, late: Double, heard played: Bool) {
    guard screen == "voice" else { return }
    print("said \(line.rawValue), over \(Int(late)) ms after it was due, \(played ? "played" : "NOT PLAYED")")
    heard.append(line.rawValue)
  }

  /// Sits through two short rests, one of them skipped, and says what was spoken (scripts/watch-screens.sh reads it).
  private static func countOutLoud(_ trainer: Trainer, _ plan: Plan) {
    var s = Session(card: plan.cards[0], plan: plan, now: Trainer.now)
    s.workout.restSeconds = 12
    trainer.pose(plan: plan, session: s, stage: .training, saved: nil)
    Task {
      trainer.change { $0.finishSet($1) }
      try? await Task.sleep(for: .seconds(15))
      let whole = heard == ["ten", "next"] && trainer.session?.rest == nil
      trainer.change { $0.finishSet($1) }
      try? await Task.sleep(for: .seconds(1))
      trainer.skipRest()
      try? await Task.sleep(for: .seconds(13))
      let skipped = heard.count == 2
      print("\(whole ? "ok" : "WRONG"): says both lines in a rest")
      print("\(skipped ? "ok" : "WRONG"): says nothing once a rest is skipped")
      print("voice finished")
      exit(0)
    }
  }

  static let sample: Plan = {
    func item(_ e: String, _ sets: Int, _ reps: Int, _ kg: Double = 0, _ group: Int? = nil) -> Plan.Item {
      Plan.Item(e: e, target: reps, group: group, sets: Array(repeating: Plan.Numbers(kg: kg, reps: reps, old: true), count: sets))
    }
    var plan = Plan()
    plan.bySession = true
    plan.voice = "amelia"
    plan.cards = [
      Plan.Card(id: "push", routineId: "push", title: "Push day", rest: 90, minutes: 25, items: [item("bench-press", 3, 8, 60), item("shoulder-press", 2, 10, 18, 1), item("lateral-raise", 2, 12, 8, 1), item("plank", 2, 45), item("exercise-bike", 1, 600)]),
      Plan.Card(id: "pull", routineId: "pull", title: "Pull day", rest: 90, minutes: 30, items: [item("one-arm-row", 3, 10, 22)]),
      Plan.Card(id: "legs", routineId: "legs", title: "Leg day", rest: 90, minutes: 35, items: [item("goblet-squat", 3, 10, 20)]),
    ]
    plan.sessions = [Plan.Slot(n: 1, card: "legs", done: true), Plan.Slot(n: 2, card: "push", done: false), Plan.Slot(n: 3, card: "pull", done: false)]
    plan.routines = ["push", "pull", "legs"]
    plan.exercises = [
      "bench-press": Exercise(name: "Barbell bench press", weighted: true, step: 2.5),
      "shoulder-press": Exercise(name: "Seated dumbbell shoulder press", weighted: true, each: true, step: 2),
      "lateral-raise": Exercise(name: "Lateral raise", weighted: true, each: true, step: 1),
      "plank": Exercise(name: "Plank", timed: .hold),
      "exercise-bike": Exercise(name: "Exercise bike", timed: .cardio),
      "one-arm-row": Exercise(name: "One-arm row", weighted: true, step: 2),
      "goblet-squat": Exercise(name: "Goblet squat", weighted: true, step: 2),
    ]
    return plan
  }()
}
#endif
