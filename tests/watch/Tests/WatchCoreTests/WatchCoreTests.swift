import Foundation
import Testing
@testable import WatchCore

private let t0 = 1_800_000_000_000.0
private let second = 1000.0

private func fixture(_ name: String) throws -> Data {
  try Data(contentsOf: Bundle.module.url(forResource: "Fixtures/\(name)", withExtension: "json")!)
}

private func item(_ e: String, _ sets: Int, _ reps: Int, _ kg: Double = 0, group: Int? = nil) -> Plan.Item {
  Plan.Item(e: e, target: reps, group: group, sets: Array(repeating: Plan.Numbers(kg: kg, reps: reps, old: true), count: sets))
}

private func plan(_ items: [Plan.Item]) -> Plan {
  var p = Plan()
  p.cards = [Plan.Card(id: "push", routineId: "push", title: "Push day", rest: 90, minutes: 25, items: items)]
  p.exercises = ["bench": Exercise(name: "Bench", weighted: true, step: 2.5), "press": Exercise(name: "Press", weighted: true, each: true, step: 2), "raise": Exercise(name: "Raise", weighted: true, step: 1), "plank": Exercise(name: "Plank", timed: .hold), "side": Exercise(name: "Side plank", timed: .hold, sides: true), "bike": Exercise(name: "Bike", timed: .cardio)]
  return p
}

private func session(_ items: [Plan.Item]) -> Session {
  let p = plan(items)
  return Session(card: p.cards[0], plan: p, now: t0)
}

@Test func wholeWorkoutWithSuperset() {
  var s = session([item("bench", 2, 8, 60), item("press", 2, 10, 18, group: 1), item("raise", 2, 12, 8, group: 1)])
  var now = t0
  var order: [Int] = [], rests = 0
  while true {
    now += 40 * second
    order.append(s.at)
    if s.finishSet(now) { break }
    if s.rest != nil {
      rests += 1
      #expect(s.restLeft(now) == 90 * second)
      now += 90 * second
      s.endRest(now)
    }
  }
  // Straight on to the partner, and a rest after each round.
  #expect(order == [0, 0, 1, 2, 1, 2])
  #expect(rests == 3)
  let w = s.finished(.done, now)!
  #expect(w.doneSets == 6 && w.exercises.count == 3 && w.finishedAt == now && w.pausedMs == nil)
}

@Test func namesThePartnerOnlyInTheMiddleOfARound() {
  var s = session([item("press", 2, 10, 18, group: 1), item("raise", 2, 12, 8, group: 1), item("bench", 1, 8, 60)])
  #expect(s.straightAfter == 1)
  s.finishSet(t0)
  #expect(s.at == 1 && s.rest == nil && s.straightAfter == nil)
  s.finishSet(t0)
  #expect(s.at == 0 && s.rest != nil && !s.bringsNew)
  s.finishSet(t0); s.finishSet(t0)
  #expect(s.at == 2 && s.bringsNew)
}

@Test func undoGoesBackToTheSet() {
  var s = session([item("bench", 1, 8, 60), item("raise", 1, 12, 8)])
  s.finishSet(t0)
  #expect(s.at == 1 && s.workout.doneSets == 1)
  s.undo(t0 + 1)
  #expect(s.at == 0 && s.workout.doneSets == 0 && s.rest == nil)
}

@Test func restCanBeChanged() {
  var s = session([item("bench", 3, 8, 60)])
  s.finishSet(t0)
  s.adjustRest(10, t0)
  #expect(s.restLeft(t0) == 100 * second)
  s.adjustRest(-10, t0 + 95 * second)
  #expect(s.rest == nil)
}

@Test func saysWhatIsLeftOfTheRest() {
  var s = session([item("bench", 3, 8, 60)])
  #expect(s.lines(t0).isEmpty)
  s.finishSet(t0)
  #expect(s.lines(t0).map(\.line) == [.ten, .next])
  #expect(s.lines(t0).map(\.at) == [t0 + 80 * second, t0 + 89 * second])
  #expect(s.lines(t0 + 85 * second).map(\.line) == [.next])
  s.adjustRest(10, t0)
  #expect(s.lines(t0).first?.at == t0 + 90 * second)
  s.pause(t0 + 20 * second)
  #expect(s.lines(t0 + 20 * second).isEmpty)
  s.resume(t0 + 50 * second)
  #expect(s.lines(t0 + 50 * second).first?.at == t0 + 120 * second)
}

@Test func aNewWeightCarriesOnButRepsDont() {
  var s = session([item("bench", 3, 8, 60)])
  #expect(s.set.oldKg && s.set.oldReps)
  s.finishSet(t0)
  s.setWeight(62.5, t0)
  s.setReps(6, t0)
  #expect(s.entry.sets.map(\.kg) == [60, 62.5, 62.5])
  #expect(s.entry.sets.map(\.reps) == [8, 6, 8])
  #expect(!s.set.oldKg && !s.set.oldReps && s.entry.sets[2].oldReps && !s.entry.sets[2].oldKg)
}

@Test func holdsLogWhatWasHeld() {
  var s = session([item("plank", 2, 45), item("side", 1, 30)])
  s.startHold(t0)
  #expect(s.due == t0 + 45 * second && s.swapsAt == nil)
  s.finishSet(t0 + 45 * second + 300)
  #expect(s.workout.exercises[0].sets[0].reps == 45)
  s.startHold(t0)
  #expect(s.rest == nil)
  s.finishSet(t0 + 20 * second)
  #expect(s.workout.exercises[0].sets[1].reps == 20)
  s.startHold(t0)
  #expect(s.swapsAt == t0 + 30 * second && s.due == t0 + 60 * second)
  let over = s.finishSet(t0 + 60 * second)
  #expect(over)
  #expect(s.workout.exercises[1].sets[0].reps == 30)
}

@Test func pausingStopsEveryClock() {
  var s = session([item("bench", 2, 8, 60)])
  s.finishSet(t0 + 10 * second)
  s.pause(t0 + 20 * second)
  #expect(s.due == nil && s.restLeft(t0 + 500 * second) == 80 * second && s.elapsed(t0 + 500 * second) == 20 * second)
  s.resume(t0 + 120 * second)
  #expect(s.restLeft(t0 + 120 * second) == 80 * second && s.elapsed(t0 + 121 * second) == 21 * second)
  #expect(s.finished(.done, t0 + 121 * second)!.pausedMs == 100 * second)
}

@Test func whatIsKept() {
  var s = session([item("bench", 2, 8, 60), item("raise", 1, 12, 8)])
  #expect(s.finished(.done, t0) == nil)
  #expect(s.finished(.time, t0)!.exercises.isEmpty)
  #expect(s.finished(.all, t0)!.doneSets == 3)
  s.finishSet(t0)
  // A missed set stays with an exercise that was started.
  #expect(s.finished(.done, t0)!.exercises.map(\.sets.count) == [2])
}

@Test func jumpingAndComingBack() {
  var s = session([item("bench", 1, 8, 60), item("raise", 1, 12, 8), item("plank", 1, 45)])
  s.jump(to: 2, t0)
  #expect(s.at == 2)
  s.finishSet(t0)
  #expect(s.at == 0)
  s.jump(to: 2, t0)
  #expect(s.at == 0)
}

@Test func asksOnlyWhenNothingIsHappening() {
  var s = session([item("bench", 2, 8, 60), item("bike", 1, 3000)])
  #expect(!s.isIdle(t0 + 19 * 60 * second) && s.isIdle(t0 + 20 * 60 * second))
  s.jump(to: 1, t0)
  s.startHold(t0)
  #expect(!s.isIdle(t0 + 80 * 60 * second))
}

@Test func survivesARestart() throws {
  var s = session([item("bench", 2, 8, 60), item("raise", 1, 12, 8)])
  s.finishSet(t0)
  #expect(try JSONDecoder().decode(Session.self, from: JSONEncoder().encode(s)) == s)
}

@Test func menuCountsWorkoutsThePhoneHasNotHad() {
  var p = plan([item("bench", 1, 8, 60)])
  p.cards.append(Plan.Card(id: "pull", routineId: "pull", title: "Pull", rest: 60, minutes: 20, items: [item("raise", 1, 12, 8)]))
  p.bySession = true
  p.sessions = [Plan.Slot(n: 1, card: "push", done: false), Plan.Slot(n: 2, card: "pull", done: false)]
  p.routines = ["push", "pull"]
  let day: (Double) -> String = { _ in "2026-12-31" }
  var menu = Menu(plan: p, done: [], today: "2026-12-31", dayOf: day)
  #expect(menu.first?.id == "push" && menu.label == "Session 1 of 2" && menu.others.map(\.note) == ["Session 2"])
  var w = Session(card: p.cards[0], plan: p, now: t0).finished(.all, t0)!
  menu = Menu(plan: p, done: [w], today: "2026-12-31", dayOf: day)
  #expect(menu.first?.id == "pull" && menu.others.map(\.note) == ["Done"])
  p.received = [w.id]
  #expect(Menu(plan: p, done: [w], today: "2026-12-31", dayOf: day).first?.id == "push")

  p.bySession = false
  p.days = [Plan.Day(date: "2026-12-31", card: "pull", done: false)]
  #expect(Menu(plan: p, done: [], today: "2026-12-31", dayOf: day).label == "Today")
  w.id = "other"
  #expect(Menu(plan: p, done: [w], today: "2026-12-31", dayOf: day).instead == "Done for today")
  // The phone hasn't been opened for a week: every routine is still there.
  let late = Menu(plan: p, done: [], today: "2027-01-20", dayOf: day)
  #expect(late.first == nil && late.instead == "Pick a workout" && late.others.count == 2)
}

@Test func lastSetsFromTheWatchWin() {
  let p = plan([item("bench", 2, 8, 60)])
  var s = Session(card: p.cards[0], plan: p, now: t0)
  s.setWeight(70, t0)
  let done = s.finished(.all, t0)!
  let next = Session(card: p.cards[0], plan: p, last: lastSets([done]), now: t0)
  #expect(next.entry.sets.map(\.kg) == [70, 70] && next.set.oldKg)
}

@Test func words() {
  let bench = Exercise(name: "Bench", weighted: true, step: 2.5), rack = Exercise(name: "Press", weighted: true, rack: [8, 12, 16])
  #expect(Words.weight(62.5, "kg") == "62.5" && Words.weight(60, "kg") == "60" && Words.weight(61.235, "lb") == "135")
  #expect(Words.nudge(60, by: 1, bench, "kg") == 62.5 && Words.nudge(61, by: 1, bench, "kg") == 62.5 && Words.nudge(61, by: -1, bench, "kg") == 60 && Words.nudge(0, by: -1, bench, "kg") == 0)
  #expect(Words.nudge(12, by: 1, rack, "kg") == 16 && Words.nudge(16, by: 1, rack, "kg") == 16 && Words.nudge(10, by: 1, rack, "kg") == 12 && Words.nudge(10, by: -1, rack, "kg") == 8)
  #expect(Words.weight(Words.nudge(61.235, by: 1, Exercise(name: "", weighted: true, step: 5), "lb"), "lb") == "140")
  #expect(Words.nudge(45, by: 1, Exercise(name: "", timed: .hold)) == 50 && Words.nudge(600, by: -1, Exercise(name: "", timed: .cardio)) == 540)
  #expect(Words.clock(48) == "0:48" && Words.clock(3730) == "1:02:10" && Words.duration(90) == "1:30 min" && Words.duration(600) == "10 min")
}

/// Written by tests/watch.test.ts, so both sides agree on what is sent.
@Test func readsThePlanThePhoneSends() throws {
  let p = try JSONDecoder().decode(Plan.self, from: fixture("plan"))
  #expect(p.v == Plan.version && p.sessions.count == 2 && p.look == .numbers && p.voice == "amelia")
  let s = Session(card: p.cards[0], plan: p, now: t0)
  #expect(s.workout.exercises.count == 4 && s.workout.exercises[1].group == 1 && s.exercises.count == 4)
  #expect(s.set.kg == 60 && s.set.oldKg)
}

/// Read by tests/watch.test.ts, so both sides agree on what comes back.
@Test func writesWorkoutsThePhoneReads() throws {
  let w = try JSONDecoder().decode(Workout.self, from: fixture("workout"))
  let written = try JSONSerialization.jsonObject(with: JSONEncoder().encode(w)) as! NSDictionary
  #expect(try written == JSONSerialization.jsonObject(with: fixture("workout")) as! NSDictionary)
}

@Test func tellsThePhoneWhereItIs() throws {
  var s = Session(card: plan([item("bench", 2, 8, 60), item("raise", 1, 12, 8)]).cards[0], plan: plan([item("bench", 2, 8, 60), item("raise", 1, 12, 8)]), now: t0)
  let fresh = Live(s)
  #expect(fresh.at == 0 && !fresh.resting && fresh.pausedAt == nil && fresh.rows.map(\.done) == [0, 0] && fresh.rows.map(\.of) == [2, 1])
  s.setWeight(70, t0)
  #expect(Live(s).workout.exercises[0].sets[0].kg == 70)
  _ = s.finishSet(t0 + 1000)
  #expect(Live(s).resting && Live(s).rows[0].done == 1)
  s.pause(t0 + 2000)
  #expect(Live(s).pausedAt == t0 + 2000)
  s.resume(t0 + 5000)
  #expect(Live(s).pausedAt == nil && Live(s).pausedMs == 3000)
}

/// Read by tests/watch.test.ts as well.
@Test func liveMatchesWhatThePhoneReads() throws {
  let live = try JSONDecoder().decode(Live.self, from: fixture("live"))
  let written = try JSONSerialization.jsonObject(with: JSONEncoder().encode(live)) as! NSDictionary
  #expect(try written == JSONSerialization.jsonObject(with: fixture("live")) as! NSDictionary)
}

@Test func keepsARideLeftPausedForHours() {
  var ride = item("bike", 1, 2700)
  ride.group = nil
  var p = plan([ride])
  p.exercises["bike"] = Exercise(name: "Bike", timed: .cardio)
  var s = Session(card: p.cards[0], plan: p, now: t0)
  s.startHold(t0 + 1000)
  s.pause(t0 + 901_000)
  #expect(Live(s).holdFrom == t0 + 1000 && Live(s).workout.id == s.workout.id)
  let kept = s.leftBehind()
  #expect(kept?.doneSets == 1 && kept?.exercises[0].sets[0].reps == 900 && kept?.finishedAt == t0 + 901_000)
  // Nothing done at all still counts as time trained.
  #expect(Session(card: p.cards[0], plan: p, now: t0).leftBehind()?.exercises.isEmpty == true)
}
