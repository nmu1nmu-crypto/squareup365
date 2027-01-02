import Foundation

/// What the phone sends: every workout that can be started, with last time's numbers filled in.
/// The other half is src/lib/watch-plan.ts, so change them together.
struct Plan: Codable, Equatable {
  static let version = 1

  var v = Plan.version
  var unit = "kg"
  var theme = "green"
  var body = "male"
  var place = "gym"
  var look = Look.numbers
  var just = false
  var hideEffort = false
  var bySession = false
  /// Who counts down the rest (`RestLine`). Missing when it's turned off on the phone.
  var voice: String?
  var cards: [Card] = []
  var sessions: [Slot] = []
  var days: [Day] = []
  var routines: [String] = []
  var exercises: [String: Exercise] = [:]
  var easier: Easier?
  var received: [String] = []

  enum Look: String, Codable { case numbers, picture }

  struct Card: Codable, Equatable, Identifiable {
    var id: String
    var routineId: String
    var title: String
    var rest: Int
    var minutes: Int
    var items: [Item]
  }

  struct Item: Codable, Equatable {
    var e: String
    var target: Int
    var group: Int?
    var sets: [Numbers]
  }

  struct Numbers: Codable, Equatable {
    var kg: Double
    var reps: Int
    var old: Bool?
  }

  struct Slot: Codable, Equatable {
    var n: Int
    var card: String
    var done: Bool
  }

  struct Day: Codable, Equatable {
    var date: String
    var card: String?
    var done: Bool
  }

  struct Easier: Codable, Equatable {
    var date: String
    var text: String
  }

  func card(_ id: String?) -> Card? { cards.first { $0.id == id } }
}

struct Exercise: Codable, Equatable {
  enum Timed: String, Codable { case hold, cardio }

  var name: String
  var weighted: Bool?
  var each: Bool?
  var timed: Timed?
  var sides: Bool?
  var steps: Bool?
  var stretch: Bool?
  var short: Bool?
  var step: Double?
  var rack: [Double]?

  static let unknown = Exercise(name: "Exercise")
}

/// Just enough of a message to know what the phone has, whichever version sent it.
struct Receipt: Codable {
  var v: Int
  var received: [String]?
  /// A workout that was under way here and now carries on on the phone.
  var taken: String?
}

/// What the watch offers first, and below it.
struct Menu: Equatable {
  struct Row: Equatable, Identifiable {
    var id: String
    var card: Plan.Card
    var note: String
  }

  /// "Session 2 of 3", "Today", or the like.
  var label = ""
  var first: Plan.Card?
  /// Said instead when there's nothing to put first.
  var instead: String?
  var others: [Row] = []

  /// `done` are workouts the phone hasn't brought in yet, so the plan doesn't know about them.
  init(plan: Plan, done: [Workout], today: String, dayOf: (Double) -> String) {
    let waiting = done.filter { !plan.received.contains($0.id) }
    var used: Set<String> = []
    if plan.bySession {
      var slots = plan.sessions
      for w in waiting.sorted(by: { ($0.finishedAt ?? 0) < ($1.finishedAt ?? 0) }) {
        // The whole round is done, so this one began the next.
        if !slots.isEmpty, slots.allSatisfy(\.done) { slots = slots.map { Plan.Slot(n: $0.n, card: $0.card, done: false) } }
        if let i = slots.firstIndex(where: { !$0.done && plan.card($0.card)?.routineId == w.routineId }) { slots[i].done = true }
      }
      if !slots.isEmpty, slots.allSatisfy(\.done) { slots = slots.map { Plan.Slot(n: $0.n, card: $0.card, done: false) } }
      if let next = slots.first(where: { !$0.done }), let card = plan.card(next.card) {
        first = card
        label = "Session \(next.n) of \(slots.count)"
        used.insert(card.routineId)
      }
      for slot in slots where slot.card != first?.id {
        guard let card = plan.card(slot.card), !used.contains(card.routineId) else { continue }
        used.insert(card.routineId)
        others.append(Row(id: card.id, card: card, note: slot.done ? "Done" : "Session \(slot.n)"))
      }
    } else if let day = plan.days.first(where: { $0.date == today }) {
      let trained = day.done || waiting.contains { $0.finishedAt.map(dayOf) == today }
      if trained {
        instead = "Done for today"
      } else if let card = plan.card(day.card) {
        first = card
        label = "Today"
        used.insert(card.routineId)
      } else {
        instead = "Rest day"
      }
    }
    for id in plan.routines {
      guard let card = plan.card(id), !used.contains(card.routineId) else { continue }
      others.append(Row(id: card.id, card: card, note: ""))
    }
    if first == nil, instead == nil {
      instead = others.isEmpty ? "No routines yet" : "Pick a workout"
    }
  }
}
