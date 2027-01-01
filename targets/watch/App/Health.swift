import Foundation
import HealthKit
import Observation

/// Apple's side of a workout: heart rate, calories and zones while it runs, and one workout in Apple Health at the end.
/// What it reads is only shown here. It never goes to the phone or to our server.
@MainActor @Observable
final class Health: NSObject {
  private(set) var heart: Int?
  private(set) var calories: Int?
  private(set) var average: Int?
  private(set) var highest: Int?
  /// From 1, with how many zones there are. Needs watchOS 27.
  private(set) var zone: Int?
  private(set) var zones = 5
  /// Heart rate through the workout, for the line at the end.
  private(set) var line: [Double] = []
  private(set) var running = false
  /// Apple Health is still writing down a workout that ended.
  private(set) var saving = false

  enum Pause { case asked, paused, running }
  /// Something other than our own buttons paused or resumed it, or asks to.
  @ObservationIgnored var onPause: ((Pause) -> Void)?

  @ObservationIgnored private let store = HKHealthStore()
  @ObservationIgnored private var session: HKWorkoutSession?
  @ObservationIgnored private var builder: HKLiveWorkoutBuilder?
  @ObservationIgnored private var done: HKWorkout?
  /// Raised with each workout, so an answer that comes late can't start one that has ended.
  @ObservationIgnored private var turn = 0

  private static let beats = HKUnit.count().unitDivided(by: .minute())
  private static let effort = HKQuantityType(.workoutEffortScore)

  /// True when Apple's workout is running. It's asked for once. After a no, nothing here shows and nobody is asked again.
  func begin(id: String, stretch: Bool, at: Double) async -> Bool {
    clear()
    guard HKHealthStore.isHealthDataAvailable() else { return false }
    let mine = turn
    try? await store.requestAuthorization(toShare: [.workoutType(), Health.effort], read: [HKQuantityType(.heartRate), HKQuantityType(.activeEnergyBurned), .workoutType()])
    guard mine == turn, store.authorizationStatus(for: .workoutType()) == .sharingAuthorized else { return false }
    let setup = HKWorkoutConfiguration()
    setup.activityType = stretch ? .flexibility : .traditionalStrengthTraining
    setup.locationType = .indoor
    guard let new = try? HKWorkoutSession(healthStore: store, configuration: setup) else { return false }
    let live = new.associatedWorkoutBuilder()
    live.dataSource = HKLiveWorkoutDataSource(healthStore: store, workoutConfiguration: setup)
    attach(new, live)
    let start = Date(timeIntervalSince1970: at / 1000)
    new.startActivity(with: start)
    do {
      try await live.beginCollection(at: start)
      // The phone's own workouts carry the same mark, which is how a rating finds its workout.
      try await live.addMetadata([HKMetadataKeyExternalUUID: id])
    } catch {
      if mine == turn {
        new.end()
        clear()
      }
      return false
    }
    NextStep.offer()
    return true
  }

  func recover(id: String, stretch: Bool, from: Double) async {
    guard session == nil else { return }
    if let old = try? await store.recoverActiveWorkoutSession() {
      let live = old.associatedWorkoutBuilder()
      live.dataSource = HKLiveWorkoutDataSource(healthStore: store, workoutConfiguration: old.workoutConfiguration)
      attach(old, live)
      read(live)
      NextStep.offer()
    } else {
      _ = await begin(id: id, stretch: stretch, at: from)
    }
  }

  private func attach(_ new: HKWorkoutSession, _ live: HKLiveWorkoutBuilder) {
    new.delegate = self
    live.delegate = self
    (session, builder, running) = (new, live, true)
  }

  func pause() { session?.pause() }
  func resume() { session?.resume() }

  /// Saves it once. True means Apple Health has it, so the phone mustn't save it as well.
  func finish(at: Double) async -> Bool {
    turn += 1
    guard let session, let builder else { return false }
    saving = true
    defer { saving = false }
    running = false
    let end = Date(timeIntervalSince1970: at / 1000)
    session.stopActivity(with: end)
    do {
      try await builder.endCollection(at: end)
      done = try await builder.finishWorkout()
    } catch {
      done = nil
    }
    session.end()
    (self.session, self.builder) = (nil, nil)
    return done != nil
  }

  func discard() async {
    turn += 1
    builder?.discardWorkout()
    session?.end()
    clear()
  }

  /// Ties the rating to the workout, as the phone does (modules/workout-effort).
  func rate(_ score: Int, id: String) async {
    // The rating can be quicker than the saving.
    for _ in 0..<50 where saving { try? await Task.sleep(for: .milliseconds(200)) }
    guard let done, store.authorizationStatus(for: Health.effort) == .sharingAuthorized else { return }
    let sample = HKQuantitySample(type: Health.effort, quantity: HKQuantity(unit: .appleEffortScore(), doubleValue: Double(score)), start: done.startDate, end: done.endDate, metadata: [HKMetadataKeyExternalUUID: id])
    _ = try? await store.relateWorkoutEffortSample(sample, with: done, activity: nil)
  }

  private func clear() {
    turn += 1
    (session, builder, done, running) = (nil, nil, nil, false)
    (heart, calories, average, highest, zone, line) = (nil, nil, nil, nil, nil, [])
  }

  private func read(_ from: HKLiveWorkoutBuilder) {
    guard from === builder else { return }
    if let s = from.statistics(for: HKQuantityType(.heartRate)) {
      if let now = s.mostRecentQuantity()?.doubleValue(for: Health.beats) {
        heart = Int(now.rounded())
        line.append(now)
        // Halved now and then, so a long workout stays a short list.
        if line.count > 1200 { line = line.enumerated().filter { $0.offset % 2 == 0 }.map(\.element) }
      }
      average = s.averageQuantity().map { Int($0.doubleValue(for: Health.beats).rounded()) }
      highest = s.maximumQuantity().map { Int($0.doubleValue(for: Health.beats).rounded()) }
    }
    if let burned = from.statistics(for: HKQuantityType(.activeEnergyBurned))?.sumQuantity() {
      calories = Int(burned.doubleValue(for: .kilocalorie()).rounded())
    }
  }

  #if DEBUG
  func pose(heart: Int?, calories: Int?, zone: Int?, average: Int? = nil, highest: Int? = nil, line: [Double] = []) {
    (self.heart, self.calories, self.zone, self.average, self.highest, self.line) = (heart, calories, zone, average, highest, line)
  }
  #endif
}

extension Health: HKWorkoutSessionDelegate, HKLiveWorkoutBuilderDelegate {
  nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didChangeTo toState: HKWorkoutSessionState, from fromState: HKWorkoutSessionState, date: Date) {
    guard toState == .paused || (toState == .running && fromState == .paused) else { return }
    Task { @MainActor in
      // Only if it's still so: pausing and carrying on quickly brings both, late.
      if workoutSession === self.session, workoutSession.state == toState { self.onPause?(toState == .paused ? .paused : .running) }
    }
  }

  nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didGenerate event: HKWorkoutEvent) {
    guard event.type == .pauseOrResumeRequest else { return }
    Task { @MainActor in
      if workoutSession === self.session { self.onPause?(.asked) }
    }
  }

  nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {
    Task { @MainActor in
      // Another app's workout took over, for example. Ours carries on without heart rate.
      if workoutSession === self.session { self.running = false }
    }
  }

  nonisolated func workoutBuilder(_ workoutBuilder: HKLiveWorkoutBuilder, didCollectDataOf collectedTypes: Set<HKSampleType>) {
    Task { @MainActor in self.read(workoutBuilder) }
  }

  nonisolated func workoutBuilderDidCollectEvent(_ workoutBuilder: HKLiveWorkoutBuilder) {}

  // Zones came with the tools for watchOS 27. Built with older ones, the app has none.
  #if compiler(>=6.4)
  @available(watchOS 27.0, *)
  nonisolated func workoutBuilder(_ workoutBuilder: HKLiveWorkoutBuilder, didUpdateWorkoutZone zoneUpdate: HKLiveWorkoutZoneUpdate) {
    let all = zoneUpdate.zoneGroup?.zoneDurations ?? []
    let place = zoneUpdate.currentZoneDuration.flatMap { now in all.firstIndex { $0.zone.index == now.zone.index } }
    Task { @MainActor in
      self.zones = max(1, all.count)
      self.zone = place.map { $0 + 1 }
    }
  }
  #endif
}
