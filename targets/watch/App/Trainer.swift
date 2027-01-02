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
  private let speaker = Speaker()
  private var talking: Task<Void, Never>?
  /// The rest being counted down out loud, and by whom.
  private var counted: (rest: Session.Rest, voice: String)?
  /// Turned off on this watch only. Off on the phone is off here as well.
  private(set) var quiet = UserDefaults.standard.bool(forKey: "quiet")
  private(set) var launched = false
  /// Goes up with every press of the Action button, so the screen comes back to the set it's about.
  private(set) var presses = 0
  private var pauseChanged = 0.0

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
    health.onPause = { [weak self] in self?.follow($0) }
    phone.start()
    if let left = session {
      // Left behind hours ago, such as when the battery ran out, so it ended with the last thing done.
      if Trainer.now - left.touchedAt > 3 * 3_600_000 {
        if let kept = left.leftBehind() { close(kept, at: left.touchedAt) }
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
    fire(opening: true)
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

  /// The Action button. Whatever is on screen, a press does the one next step, so nobody has to look.
  func press() {
    presses += 1
    switch stage {
    // With nothing left for today it only opens the list, rather than guess.
    case .home: if let next = menu?.first { start(next) }
    case .training:
      if asksIfTraining {
        stillTraining()
        tap(.click)
      } else if session?.pausedAt != nil {
        resume()
      } else if session?.just == true {
        tickNext()
      } else {
        mainAction()
      }
    case .effort: rate(nil)
    case .summary: home()
    }
  }

  /// In Just train the next step is the next exercise ticked off. The last one doesn't end the workout.
  private func tickNext() {
    guard let next = session?.workout.exercises.firstIndex(where: { $0.next != nil }) else { return }
    change { $0.tick(next, $1) }
    tap(.success)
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

  /// What the one big button on screen does. Double tap presses that button itself.
  func mainAction() {
    guard let s = session, stage == .training, s.pausedAt == nil, !s.just else { return }
    if s.allDone { end(.done) } else if s.rest != nil { skipRest() } else if s.exercise.timed != nil, s.holdFrom == nil { startHold() } else { finishSet() }
  }

  func skipRest() {
    change { $0.endRest($1) }
    tap(.start)
  }

  func startHold() {
    change { $0.startHold($1) }
    tap(.start)
  }

  func pause() {
    guard session != nil, session?.pausedAt == nil else { return }
    change { $0.pause($1) }
    pauseChanged = Trainer.now
    tap(.stop)
    health.pause()
  }

  func resume() {
    guard session?.pausedAt != nil else { return }
    change { $0.resume($1) }
    pauseChanged = Trainer.now
    tap(.start)
    health.resume()
  }

  /// Paused or resumed outside our own screens: by the workout card in the Smart Stack, or by pressing the crown and
  /// the side button together. Without this the watch would pause and our clocks would run on.
  private func follow(_ how: Health.Pause) {
    guard let session else { return }
    switch how {
    case .asked:
      // The same press can also reach us as PauseWorkout, and twice would undo it.
      guard Trainer.now - pauseChanged > 1000 else { return }
      if session.pausedAt == nil { pause() } else { resume() }
    case .paused:
      if session.pausedAt == nil { change { $0.pause($1) }; pauseChanged = Trainer.now }
    case .running:
      if session.pausedAt != nil { change { $0.resume($1) }; pauseChanged = Trainer.now }
    }
  }

  func end(_ keep: Session.Keep) {
    guard let s = session else { return }
    let hidesEffort = plan?.hideEffort ?? false
    let now = Trainer.now
    guard let done = s.finished(keep, now) else { return discard() }
    close(done, at: now)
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
    countDown()
    alarm?.cancel()
    idling?.cancel()
    UNUserNotificationCenter.current().removeAllPendingNotificationRequests()
    Disk.remove(.session)
    tellPhone()
  }

  /// Puts it in the outbox first, and in Apple Health and on its way to the phone after that.
  private func close(_ done: Workout, at: Double) {
    outbox.append(done)
    Disk.write(outbox, .outbox)
    Task {
      let kept = await health.finish(at: at)
      update(done.id) { $0.inHealth = kept }
      deliver(done.id)
    }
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
    if let here = plan?.received, outbox.contains(where: { here.contains($0.id) }) {
      outbox.removeAll { here.contains($0.id) }
      Disk.write(outbox, .outbox)
    }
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

  func take(_ data: Data) {
    guard let receipt = try? JSONDecoder().decode(Receipt.self, from: data) else { return }
    // They picked the phone for the rest of this workout. It has every set, and will save it to Apple Health.
    if let session, session.workout.id == receipt.taken {
      tap(.stop)
      discard()
    }
    let here = Set(receipt.received ?? [])
    if outbox.contains(where: { here.contains($0.id) && $0.id != saved?.id }) {
      outbox.removeAll { here.contains($0.id) && $0.id != saved?.id }
      Disk.write(outbox, .outbox)
    }
    if receipt.v == Plan.version, let new = try? JSONDecoder().decode(Plan.self, from: data) {
      plan = new
      Disk.write(new, .plan)
      // The voice may have changed.
      countDown()
    } else if receipt.v == 0 {
      // The phone was erased or signed out.
      plan = nil
      Disk.remove(.plan)
    }
  }

  private func tellPhone() {
    phone.live(session.map { Live($0) })
  }

  private func store() {
    guard let session else { return }
    Disk.write(session, .session)
    tellPhone()
  }

  // MARK: - Clocks

  /// Waits for the end of a rest or a hold, whichever is running, and for a watch left on by mistake.
  private func schedule() {
    countDown()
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

  func toggleVoice() {
    quiet.toggle()
    UserDefaults.standard.set(quiet, forKey: "quiet")
    tap(.click)
    countDown()
  }

  /// Plans what is said in the rest under way. Pausing, skipping or changing that rest cuts off what was being said.
  /// One that ran out may still be saying its last word.
  private func countDown() {
    let now = Trainer.now
    var new: (rest: Session.Rest, voice: String)?
    if let s = session, s.pausedAt == nil, let rest = s.rest, let voice = plan?.voice, !quiet { new = (rest, voice) }
    guard new?.rest != counted?.rest || new?.voice != counted?.voice else { return }
    talking?.cancel()
    let speaker = self.speaker
    if let old = counted, old.rest.until > now { Task { await speaker.hush() } }
    counted = new
    guard let new, let lines = session?.lines(now), !lines.isEmpty else { return }
    talking = Task {
      await speaker.ready(new.voice)
      for (line, at) in lines {
        try? await Task.sleep(for: .milliseconds(max(0, at - Trainer.now)), tolerance: .milliseconds(50))
        if Task.isCancelled { return }
        // Held up while the watch was asleep, so it would be wrong by now.
        guard Trainer.now - at < 1500 else { continue }
        // On its own, so the end of the rest doesn't cut off the last word.
        Task {
          let heard = await speaker.say(line, new.voice)
          #if DEBUG
          Demo.said(line, late: Trainer.now - at, heard: heard)
          #endif
        }
      }
    }
  }

  /// `opening` is a look at the watch rather than the clock running out, so what was already said isn't said again.
  private func fire(opening: Bool = false) {
    guard let s = session, s.pausedAt == nil else { return }
    let now = Trainer.now
    if let rest = s.rest, rest.until <= now {
      change { $0.endRest($1) }
      tap(.notification)
    } else if s.holdFrom != nil, let due = s.due, due <= now {
      if !opening { tap(.notification) }
      // A hold is over when its time is. Cardio goes on until they say so.
      if s.exercise.timed == .hold { finishHold(at: due) }
    } else if !opening, let swap = s.swapsAt, swap <= now {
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
