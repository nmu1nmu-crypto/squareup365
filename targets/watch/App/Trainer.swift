import Foundation
import Observation
import UserNotifications
import WatchKit

/// Runs the app: which screen is showing, the workout in progress, and what still has to reach the phone.
@MainActor @Observable
final class Trainer {
  static let shared = Trainer()

  enum Stage: Equatable { case home, training, effort, summary }

  private(set) var plan: Plan?
  private(set) var session: Session?
  private(set) var stage = Stage.home
  /// The one just finished, for the last two screens.
  private(set) var saved: Workout?
  /// Finished here and not yet known to be on the phone.
  private(set) var outbox: [Workout] = []
  /// Shows "Still training?".
  var asksIfTraining = false

  let health = Health()
  private let phone = PhoneLink()
  private var alarm: Task<Void, Never>?
  private var idling: Task<Void, Never>?
  private var launched = false

  static var now: Double { Date().timeIntervalSince1970 * 1000 }

  // MARK: - Opening

  func launch() {
    guard !launched else { return }
    launched = true
    #if DEBUG
    if Demo.show(on: self) { return }
    #endif
    plan = Disk.read(Plan.self, .plan)
    outbox = Disk.read([Workout].self, .outbox) ?? []
    session = Disk.read(Session.self, .session)
    phone.onPlan = { [weak self] in self?.take($0) }
    phone.onReady = { [weak self] in self?.catchUp() }
    phone.start()
    if let left = session {
      // Left behind hours ago, such as when the battery ran out, so it ended with the last thing done.
      if Trainer.now - left.touchedAt > 3 * 3_600_000 {
        close(left, .done, at: left.touchedAt)
        session = nil
        Disk.remove(.session)
      } else {
        stage = .training
        schedule()
        recover()
      }
    }
  }

  func opened() {
    guard launched else { return }
    catchUp()
    fire()
  }

  /// Picks up Apple's side of a workout that was under way, or starts it again.
  func recover() {
    guard let session, !health.running else { return }
    let stretch = isStretching(session)
    Task { await health.recover(id: session.workout.id, stretch: stretch, from: session.workout.startedAt) }
  }

  var menu: Menu? {
    guard let plan else { return nil }
    return Menu(plan: plan, done: outbox, today: Trainer.day(Trainer.now), dayOf: Trainer.day)
  }

  /// Only on the day it was worked out.
  var easier: String? {
    guard let easier = plan?.easier, easier.date == Trainer.day(Trainer.now) else { return nil }
    return easier.text
  }

  static func day(_ at: Double) -> String {
    let c = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: Date(timeIntervalSince1970: at / 1000))
    return String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!)
  }

  // MARK: - Training

  func start(_ card: Plan.Card) {
    guard let plan, session == nil, !card.items.isEmpty else { return }
    let waiting = outbox.filter { !plan.received.contains($0.id) }
    let new = Session(card: card, plan: plan, last: lastSets(waiting), now: Trainer.now)
    session = new
    stage = .training
    store()
    tap(.start)
    tellPhone()
    Task {
      let on = await health.begin(id: new.workout.id, stretch: isStretching(new), at: new.workout.startedAt)
      // Without Apple's workout session the app sleeps when the wrist drops, so the end of a rest comes as a notification.
      if !on { _ = try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) }
      schedule()
    }
  }

  /// Starts what is first on the list, for the Action button.
  func startNext() {
    guard session == nil, let card = menu?.first ?? menu?.others.first?.card else { return }
    start(card)
  }

  /// Every change goes through here, so it's on disk before anything else happens.
  func change(_ step: (inout Session, Double) -> Void) {
    guard var s = session else { return }
    step(&s, Trainer.now)
    session = s
    store()
    schedule()
  }

  func finishSet() {
    var over = false
    change { s, now in over = s.finishSet(now) }
    tap(.success)
    if over { end(.done) }
  }

  /// The one big button, for double tap and the Action button as well.
  func mainAction() {
    guard let s = session, stage == .training, s.pausedAt == nil, !s.just else { return }
    if s.rest != nil { change { $0.endRest($1) } } else if s.exercise.timed != nil, s.holdFrom == nil { startHold() } else { finishSet() }
  }

  func startHold() {
    change { $0.startHold($1) }
    tap(.start)
  }

  func pause() {
    change { $0.pause($1) }
    health.pause()
  }

  func resume() {
    change { $0.resume($1) }
    health.resume()
  }

  func end(_ keep: Session.Keep) {
    guard let s = session else { return }
    let hidesEffort = plan?.hideEffort ?? false
    guard let done = close(s, keep, at: Trainer.now) else { return discard() }
    saved = done
    leave()
    stage = hidesEffort || done.exercises.isEmpty ? .summary : .effort
  }

  func discard() {
    leave()
    stage = .home
    Task { await health.discard() }
  }

  private func leave() {
    session = nil
    asksIfTraining = false
    alarm?.cancel()
    idling?.cancel()
    UNUserNotificationCenter.current().removeAllPendingNotificationRequests()
    Disk.remove(.session)
    tellPhone()
  }

  /// Puts it in the outbox first, and in Apple Health and on its way to the phone after that.
  @discardableResult
  private func close(_ s: Session, _ keep: Session.Keep, at: Double) -> Workout? {
    guard let done = s.finished(keep, at) else { return nil }
    outbox.append(done)
    Disk.write(outbox, .outbox)
    Task {
      let kept = await health.finish(at: at)
      update(done.id) { $0.inHealth = kept }
      deliver(done.id)
    }
    return done
  }

  func rate(_ score: Int?) {
    if let score, let saved {
      self.saved?.effort = score
      update(saved.id) { $0.effort = score }
      deliver(saved.id)
      Task { await health.rate(score, id: saved.id) }
    }
    stage = .summary
  }

  func home() {
    saved = nil
    stage = .home
  }

  // MARK: - The phone

  private func update(_ id: String, _ edit: (inout Workout) -> Void) {
    guard let i = outbox.firstIndex(where: { $0.id == id }) else { return }
    edit(&outbox[i])
    Disk.write(outbox, .outbox)
  }

  private func deliver(_ id: String) {
    // Still being saved to Apple Health, so the phone can't be told yet who saves it.
    guard let w = outbox.first(where: { $0.id == id }), w.inHealth != nil else { return }
    phone.send(w)
  }

  /// Sends again whatever the phone hasn't said it has.
  private func catchUp() {
    if plan == nil { phone.ask() }
    for w in outbox where w.id != saved?.id || stage == .home {
      if w.inHealth == nil, !health.saving { update(w.id) { $0.inHealth = true } }
      deliver(w.id)
    }
    tellPhone()
  }

  private func take(_ data: Data) {
    guard let receipt = try? JSONDecoder().decode(Receipt.self, from: data) else { return }
    let here = Set(receipt.received ?? [])
    if outbox.contains(where: { here.contains($0.id) && $0.id != saved?.id }) {
      outbox.removeAll { here.contains($0.id) && $0.id != saved?.id }
      Disk.write(outbox, .outbox)
    }
    if receipt.v == Plan.version, let new = try? JSONDecoder().decode(Plan.self, from: data) {
      plan = new
      Disk.write(new, .plan)
    } else if receipt.v == 0 {
      // The phone was erased or signed out.
      plan = nil
      Disk.remove(.plan)
    }
  }

  private func tellPhone() {
    phone.live(session.map { PhoneLink.Live(id: $0.workout.id, title: $0.workout.title, startedAt: $0.workout.startedAt) })
  }

  private func store() {
    if let session { Disk.write(session, .session) }
  }

  // MARK: - Clocks

  /// Waits for the end of a rest or a hold, whichever is running, and for a watch left on by mistake.
  private func schedule() {
    alarm?.cancel()
    idling?.cancel()
    let center = UNUserNotificationCenter.current()
    center.removeAllPendingNotificationRequests()
    guard let s = session else { return }
    let now = Trainer.now
    if let next = [s.swapsAt, s.due].compactMap({ $0 }).filter({ $0 > now }).min() {
      alarm = Task { [weak self] in
        try? await Task.sleep(for: .milliseconds(max(0, next - Trainer.now)))
        if !Task.isCancelled { self?.fire() }
      }
      if !health.running, let due = s.due, due - now > 1000 {
        let note = UNMutableNotificationContent()
        note.title = s.holdFrom == nil ? "Rest over" : "Time’s up"
        note.body = "\(s.exercise.name), \(Words.set(s.exercise, s.set, plan?.unit ?? "kg"))"
        note.sound = .default
        center.add(UNNotificationRequest(identifier: "due", content: note, trigger: UNTimeIntervalNotificationTrigger(timeInterval: (due - now) / 1000, repeats: false)))
      }
    } else if s.due != nil, s.holdFrom == nil || s.exercise.timed == .hold {
      fire()
      return
    }
    if s.pausedAt == nil, !s.just {
      let at = max(s.touchedAt, s.due ?? 0) + Session.idle
      idling = Task { [weak self] in
        try? await Task.sleep(for: .milliseconds(max(1000, at - Trainer.now)))
        guard !Task.isCancelled, let self, self.session?.isIdle(Trainer.now) == true else { return }
        self.asksIfTraining = true
        self.tap(.notification)
      }
    }
  }

  private func fire() {
    guard let s = session, s.pausedAt == nil else { return }
    let now = Trainer.now
    if let rest = s.rest, rest.until <= now {
      change { $0.endRest($1) }
      tap(.notification)
    } else if s.holdFrom != nil, let due = s.due, due <= now {
      tap(.notification)
      // A hold is over when its time is. Cardio goes on until they say so.
      if s.exercise.timed == .hold { finishHold(at: due) }
    } else if let swap = s.swapsAt, swap <= now {
      tap(.directionUp)
      schedule()
    }
  }

  private func finishHold(at due: Double) {
    guard var s = session else { return }
    // Counted from when the time was up, also when the watch was asleep.
    let over = s.finishSet(due)
    session = s
    store()
    schedule()
    if over { end(.done) }
  }

  func stillTraining() {
    asksIfTraining = false
    change { $0.touchedAt = $1 }
  }

  private func isStretching(_ s: Session) -> Bool {
    !s.workout.exercises.isEmpty && s.workout.exercises.allSatisfy { s.exercises[$0.exerciseId]?.stretch == true }
  }

  private func tap(_ kind: WKHapticType) { WKInterfaceDevice.current().play(kind) }

  #if DEBUG
  func pose(plan: Plan?, session: Session?, stage: Stage, saved: Workout?) {
    (self.plan, self.session, self.stage, self.saved) = (plan, session, stage, saved)
  }
  #endif
}

/// Small files in the app's own folder.
enum Disk: String {
  case plan, session, outbox

  private var url: URL {
    let folder = URL.applicationSupportDirectory
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    return folder.appending(path: "\(rawValue).json")
  }

  static func read<X: Decodable>(_ type: X.Type, _ file: Disk) -> X? {
    (try? Data(contentsOf: file.url)).flatMap { try? JSONDecoder().decode(type, from: $0) }
  }

  static func write(_ value: some Encodable, _ file: Disk) {
    guard let data = try? JSONEncoder().encode(value) else { return }
    try? data.write(to: file.url, options: .atomic)
  }

  static func remove(_ file: Disk) { try? FileManager.default.removeItem(at: file.url) }
}
