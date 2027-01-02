import SwiftUI

/// A workout under way: the list to the left, the set in the middle, and time, body and End to the right of it.
struct TrainingView: View {
  var session: Session
  @Environment(Trainer.self) private var trainer
  @Environment(\.look) private var look
  @Environment(\.isLuminanceReduced) private var dimmed
  @State private var page: Page = .now

  enum Page: Hashable { case body, now, list }

  var body: some View {
    @Bindable var trainer = trainer
    NavigationStack {
      if dimmed {
        DimView(session: session)
      } else {
        TabView(selection: $page) {
          BodyView(session: session, back: { page = .now }).tag(Page.body)
          NowView(session: session, openList: { page = .list }, openEnd: { page = .body }).tag(Page.now)
          ListView(session: session, back: { page = .now }).tag(Page.list)
        }
        .tabViewStyle(.page(indexDisplayMode: .never))
        .onChange(of: trainer.presses) { page = .now }
        .heading(page == .now && session.rest != nil && !session.just ? nil : title, besideButton: canPause || canMute)
        .toolbar {
          if page == .now, session.rest != nil, !session.just {
            ToolbarItem(placement: .topBarLeading) {
              Button { trainer.change { $0.undo($1) } } label: { Image(systemName: "chevron.left").foregroundStyle(Look.text) }
                .tint(Look.raised)
                .accessibilityLabel("Take back the last set")
            }
          } else if canPause {
            ToolbarItem(placement: .topBarLeading) {
              Button { trainer.pause() } label: { Image(systemName: "pause.fill").foregroundStyle(Look.amber) }
                .tint(Look.raised)
                .accessibilityLabel("Pause")
            }
          } else if canMute {
            ToolbarItem(placement: .topBarLeading) {
              Button { trainer.toggleVoice() } label: { Image(systemName: trainer.quiet ? "speaker.slash.fill" : "speaker.wave.2.fill").foregroundStyle(trainer.quiet ? Look.muted : look.ink) }
                .tint(Look.raised)
                .accessibilityLabel(trainer.quiet ? "Turn on rest voice" : "Turn off rest voice")
            }
          }
        }
      }
    }
    #if DEBUG
    .onAppear { if let start = Demo.page { page = start } }
    #endif
    .alert("Still training?", isPresented: $trainer.asksIfTraining) {
      Button("Yes") { trainer.stillTraining() }
      Button("End workout") { trainer.stillTraining(); page = .body }
    }
  }

  /// Pause sits in the corner of the set, except in a rest, where taking back a set has that corner.
  private var canPause: Bool { page == .now && session.pausedAt == nil && !session.allDone && (session.rest == nil || session.just) }

  /// The voice that counts down the rest. Just train has no rests.
  private var canMute: Bool { page == .body && trainer.plan?.voice != nil && !session.just }

  private var title: String {
    switch page {
    case .body: return session.workout.title
    case .list: return "Exercises"
    case .now:
      if session.just { return session.workout.title }
      let n = session.setIndex + 1, of = session.entry.sets.count
      if of == 1 { return "\(session.at + 1) of \(session.workout.exercises.count)" }
      return "\(session.inSuperset ? "Round" : "Set") \(n) of \(of)"
    }
  }
}

struct NowView: View {
  var session: Session
  var openList: () -> Void
  var openEnd: () -> Void

  var body: some View {
    if session.just {
      JustView(session: session, openList: openList)
    } else if session.pausedAt != nil {
      PausedView(session: session)
    } else if session.allDone {
      // Everything ticked, such as after taking back nothing: only the end is left.
      AllDoneView()
    } else if session.rest != nil {
      RestView(session: session)
    } else if session.exercise.timed != nil {
      TimedView(session: session)
    } else {
      SetView(session: session)
    }
  }
}

private struct PausedView: View {
  var session: Session
  @Environment(Trainer.self) private var trainer
  @Environment(\.look) private var look

  var body: some View {
    VStack(spacing: 4) {
      Spacer()
      Text("Paused").font(.system(size: 26 * look.scale, weight: .bold))
      Text("\(Words.clock(session.elapsed(Trainer.now) / 1000)) so far").foregroundStyle(Look.body)
      Spacer()
      Button("Resume") { trainer.resume() }.buttonStyle(Pill(fill: look.accent, ink: look.onAccent)).handGestureShortcut(.primaryAction)
    }
    .foot()
  }
}

private struct AllDoneView: View {
  @Environment(Trainer.self) private var trainer
  @Environment(\.look) private var look

  var body: some View {
    VStack {
      Spacer()
      Text("All sets done").font(.system(size: 22 * look.scale, weight: .bold))
      Spacer()
      Button("Finish") { trainer.end(.done) }.buttonStyle(Pill(fill: look.accent, ink: look.onAccent)).handGestureShortcut(.primaryAction)
    }
    .foot()
  }
}

extension View {
  /// Lets the big buttons sit close to the bottom of the screen.
  func foot() -> some View {
    padding(.horizontal, 4).padding(.bottom, 8).frame(maxWidth: .infinity, maxHeight: .infinity).ignoresSafeArea(edges: .bottom)
  }
}

// MARK: - A set

struct SetView: View {
  var session: Session
  @Environment(Trainer.self) private var trainer
  @Environment(\.look) private var look
  @State private var editing: AdjustView.What?

  var body: some View {
    let e = session.exercise
    let picture = trainer.plan?.look == .picture
    VStack(spacing: 0) {
      if picture {
        Picture(id: session.entry.exerciseId, name: e.name).frame(maxHeight: .infinity)
        name(e, 14).multilineTextAlignment(.center).padding(.vertical, 2)
      } else {
        name(e, 18).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading).padding(.horizontal, 8)
      }
      HStack(spacing: 6) {
        if e.weighted == true { tile(.weight, picture) }
        tile(.reps, picture)
      }
      Vitals().padding(.vertical, 5 * look.scale)
      Button { trainer.finishSet() } label: {
        VStack(spacing: 0) {
          Text("Done")
          if let mate = session.straightAfter { Text("then \(session.about(mate).name)").font(.system(size: 13 * look.scale, weight: .medium)) }
        }
      }
      .buttonStyle(Pill(fill: look.accent, ink: look.onAccent, height: picture ? 46 : 50, size: 20))
      .handGestureShortcut(.primaryAction)
    }
    .foot()
    .sheet(item: $editing) { AdjustView(what: $0) }
    .onChange(of: trainer.presses) { editing = nil }
    #if DEBUG
    .onAppear { if Demo.adjusts { editing = .weight } }
    #endif
  }

  private func name(_ e: Exercise, _ size: CGFloat) -> some View {
    Text(e.name).font(.system(size: size * look.scale, weight: .semibold)).lineLimit(2).minimumScaleFactor(0.75)
  }

  private func tile(_ what: AdjustView.What, _ slim: Bool) -> some View {
    let e = session.exercise, s = session.set, unit = trainer.plan?.unit ?? "kg"
    let value = what == .weight ? Words.weight(s.kg, unit) : "\(s.reps)"
    let label = what == .weight ? Words.unit(e, unit) : Words.repsUnit(e, s.reps)
    let old = what == .weight ? s.oldKg : s.oldReps
    let number = Text(value).figures((slim ? 24 : 38) * look.scale).foregroundStyle(old ? Look.old : Look.text)
    let word = Text(label).font(.system(size: 14 * look.scale)).lineLimit(1).minimumScaleFactor(0.7).foregroundStyle(look.soft)
    return Button { editing = what } label: {
      Group {
        if slim { HStack(alignment: .firstTextBaseline, spacing: 4) { number; word } } else { VStack(spacing: -2) { number; word } }
      }
      .frame(maxWidth: .infinity)
      .padding(.vertical, slim ? 3 : 6 * look.scale)
      .padding(.horizontal, 4)
      .background(Look.card, in: .rect(cornerRadius: 18))
    }
    .buttonStyle(.plain)
    .accessibilityLabel("\(value) \(label)\(old ? ", same as last time" : "")")
    .accessibilityHint("Changes it")
  }
}

/// Changes a number with the crown or the two buttons.
struct AdjustView: View {
  enum What: Int, Identifiable { case weight, reps; var id: Int { rawValue } }

  var what: What
  @Environment(Trainer.self) private var trainer
  @Environment(\.look) private var look
  @Environment(\.dismiss) private var dismiss
  @State private var turn = 0.0
  @State private var clicks = 0
  @State private var before: String?

  var body: some View {
    if let session = trainer.session, !session.allDone {
      let e = session.exercise, s = session.set, unit = trainer.plan?.unit ?? "kg"
      let weight = what == .weight
      let value = weight ? Words.weight(s.kg, unit) : e.timed == .cardio && e.short != true ? Words.clock(Double(s.reps)) : "\(s.reps)"
      let label = weight ? Words.unit(e, unit) : e.timed == .cardio && e.short != true ? "minutes" : e.timed != nil ? "seconds\(e.sides == true ? " a side" : "")" : Words.repsUnit(e, s.reps)
      VStack(spacing: 0) {
        Spacer()
        HStack(spacing: 2) {
          nudge("minus", "Less", -1)
          VStack(spacing: -4) {
            Text(value).figures(48 * look.scale)
            Text(label).font(.system(size: 15 * look.scale)).foregroundStyle(look.soft)
          }
          .frame(maxWidth: .infinity)
          nudge("plus", "More", 1)
        }
        Text(before.map { "\(s.oldKg || s.oldReps ? "Last time" : "It was") \($0)" } ?? " ").font(.system(size: 14 * look.scale)).foregroundStyle(Look.muted).padding(.top, 6)
        Spacer()
        Button("OK") { dismiss() }.buttonStyle(Pill(fill: look.accent, ink: look.onAccent)).handGestureShortcut(.primaryAction)
      }
      .foot()
      .focusable()
      .digitalCrownRotation($turn, from: -10_000, through: 10_000, by: 1, sensitivity: .low, isContinuous: false, isHapticFeedbackEnabled: true)
      .onChange(of: turn) { _, now in
        let at = Int(now.rounded())
        guard at != clicks else { return }
        change(at - clicks)
        clicks = at
      }
      .onAppear { before = "\(value) \(label)" }
    } else {
      // The set ended while this was open.
      Color.clear.onAppear { dismiss() }
    }
  }

  private func nudge(_ icon: String, _ label: String, _ by: Int) -> some View {
    Button { change(by) } label: {
      Image(systemName: icon).font(.system(size: 20 * look.scale, weight: .semibold)).frame(width: 44 * look.scale, height: 44 * look.scale).background(Look.raised, in: .circle)
    }
    .buttonStyle(.plain)
    .buttonRepeatBehavior(.enabled)
    .accessibilityLabel(label)
  }

  private func change(_ turns: Int) {
    let unit = trainer.plan?.unit ?? "kg"
    trainer.change { s, now in
      if what == .weight { s.setWeight(Words.nudge(s.set.kg, by: turns, s.exercise, unit), now) } else { s.setReps(Words.nudge(s.set.reps, by: turns, s.exercise), now) }
    }
  }
}

// MARK: - Rest

struct RestView: View {
  var session: Session
  @Environment(Trainer.self) private var trainer
  @Environment(Health.self) private var health
  @Environment(\.look) private var look
  /// Heart rate when the set ended, to show how far it has dropped.
  @State private var peak: Int?

  var body: some View {
    TimelineView(.periodic(from: .now, by: 0.5)) { _ in
      let now = Trainer.now
      let left = (session.restLeft(now) / 1000).rounded(.up)
      let unit = trainer.plan?.unit ?? "kg"
      VStack(spacing: 4 * look.scale) {
        if session.bringsNew {
          Picture(id: session.entry.exerciseId, name: session.exercise.name).frame(maxHeight: .infinity)
          (Text("Next ").foregroundStyle(Look.body) + Text(session.exercise.name)).font(.system(size: 17 * look.scale, weight: .semibold)).lineLimit(2).minimumScaleFactor(0.75).multilineTextAlignment(.center)
          Text(Words.sets(session.exercise, session.entry, unit)).font(.system(size: 14 * look.scale)).foregroundStyle(Look.body).lineLimit(1).minimumScaleFactor(0.7)
          HStack(spacing: 6) {
            Text(Words.clock(left)).figures(21 * look.scale).foregroundStyle(look.rest).frame(maxWidth: .infinity).frame(height: 46 * look.scale).background(Look.card, in: .capsule)
            skip
          }
        } else {
          Ring(part: part(now), colour: look.rest) {
            Text(Words.clock(left)).figures(34 * look.scale)
            if let heart = health.heart {
              HStack(spacing: 4) {
                Image(systemName: "heart.fill").font(.system(size: 10 * look.scale)).foregroundStyle(Look.red)
                Text("\(heart)").foregroundStyle(Look.body)
                if let peak, peak - heart > 2 { Text("↓\(peak - heart)").fontWeight(.semibold).foregroundStyle(look.ink).accessibilityLabel("down \(peak - heart)") }
              }
              .font(.system(size: 14 * look.scale)).monospacedDigit().lineLimit(1)
            }
          }
          (Text("Next ").foregroundStyle(Look.body) + Text(next(unit)).fontWeight(.semibold)).font(.system(size: 15 * look.scale)).lineLimit(1).minimumScaleFactor(0.7)
          HStack(spacing: 6) {
            Button("−10") { trainer.change { $0.adjustRest(-10, $1) } }.buttonStyle(Pill(fill: Look.raised, ink: Look.text, height: 46, size: 17)).accessibilityLabel("10 seconds less")
            skip
            Button("+10") { trainer.change { $0.adjustRest(10, $1) } }.buttonStyle(Pill(fill: Look.raised, ink: Look.text, height: 46, size: 17)).accessibilityLabel("10 seconds more")
          }
        }
      }
      .foot()
    }
    .onChange(of: health.heart, initial: true) { _, now in
      // It often climbs a little more in the first seconds.
      if let now { peak = max(peak ?? now, now) }
    }
  }

  private var skip: some View {
    Button("Skip") { trainer.skipRest() }.buttonStyle(Pill(fill: look.rest, ink: look.onRest, height: 46, size: 17)).handGestureShortcut(.primaryAction)
  }

  private func part(_ now: Double) -> Double {
    guard let rest = session.rest, rest.until > rest.from else { return 0 }
    return session.restLeft(now) / (rest.until - rest.from)
  }

  /// In a superset the partner's name matters more than the numbers.
  private func next(_ unit: String) -> String {
    session.rest?.exercise == session.at ? Words.set(session.exercise, session.set, unit) : session.exercise.name
  }
}

// MARK: - Holds and cardio

struct TimedView: View {
  var session: Session
  @Environment(Trainer.self) private var trainer
  @Environment(Health.self) private var health
  @Environment(\.look) private var look
  @State private var editing: AdjustView.What?

  var body: some View {
    let e = session.exercise
    TimelineView(.periodic(from: .now, by: 0.5)) { _ in
      let held = session.held(Trainer.now)
      let left = Double(session.holdTarget) - held
      VStack(spacing: 4 * look.scale) {
        Text(e.name).font(.system(size: 17 * look.scale, weight: .semibold)).lineLimit(e.timed == .hold ? 1 : 2).minimumScaleFactor(0.7).frame(maxWidth: .infinity, alignment: e.timed == .hold ? .center : .leading)
        if e.timed == .hold { hold(left) } else { cardio(left) }
        if e.timed == .hold { Vitals() }
        HStack(spacing: 6) {
          Button(session.holdFrom == nil ? "Start" : "Finish") { trainer.mainAction() }
            .buttonStyle(Pill(fill: look.accent, ink: look.onAccent, height: 46))
            .handGestureShortcut(.primaryAction)
        }
      }
      .foot()
    }
    .sheet(item: $editing) { AdjustView(what: $0) }
    .onChange(of: trainer.presses) { editing = nil }
  }

  private func hold(_ left: Double) -> some View {
    let sides = session.exercise.sides == true, reps = Double(session.set.reps)
    // With two sides the clock counts each one down.
    let first = sides && left > reps
    return Button { if session.holdFrom == nil { editing = .reps } } label: {
      Ring(part: 1 - left / Double(max(1, session.holdTarget)), colour: look.accent) {
        Text(Words.clock((first ? left - reps : max(0, left)).rounded(.up))).figures(34 * look.scale)
        Text(session.holdFrom == nil ? (sides ? "each side" : "ready") : sides ? (first ? "first side" : "other side") : "of \(Words.clock(reps))").font(.system(size: 14 * look.scale)).foregroundStyle(look.soft)
      }
    }
    .buttonStyle(.plain)
  }

  private func cardio(_ left: Double) -> some View {
    let over = left <= 0
    return VStack(alignment: .leading, spacing: 0) {
      Button { if session.holdFrom == nil { editing = .reps } } label: {
        VStack(alignment: .leading, spacing: 0) {
          Text(Words.clock(over ? session.held(Trainer.now) : left.rounded(.up))).figures(50 * look.scale)
          Text(session.holdFrom == nil ? "ready when you are" : over ? "done, keep going if you like" : "left of \(Words.duration(session.holdTarget))").font(.system(size: 14 * look.scale)).foregroundStyle(Look.muted).lineLimit(1).minimumScaleFactor(0.7)
        }
      }
      .buttonStyle(.plain)
      Spacer(minLength: 0)
      HStack {
        Vitals()
        Spacer()
        if let zone = health.zone { Text("Zone \(zone)").font(.system(size: 14 * look.scale, weight: .semibold)).foregroundStyle(Look.zoneColour(zone, health.zones)) }
      }
      if let zone = health.zone { ZoneBar(zone: zone, of: health.zones).padding(.top, 4) }
      Spacer(minLength: 0)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }
}

// MARK: - Just train

struct JustView: View {
  var session: Session
  var openList: () -> Void
  @Environment(Trainer.self) private var trainer
  @Environment(\.look) private var look
  @State private var ending = false

  var body: some View {
    let ticked = session.workout.exercises.count { $0.next == nil }
    TimelineView(.periodic(from: .now, by: 1)) { _ in
      VStack(spacing: 2) {
        Spacer(minLength: 0)
        Text(session.pausedAt == nil ? "Just train" : "Paused").font(.system(size: 15 * look.scale)).foregroundStyle(look.soft)
        Text(Words.clock(session.elapsed(Trainer.now) / 1000)).figures(56 * look.scale)
        Text("\(ticked) of \(Words.count(session.workout.exercises.count, "exercise")) done").font(.system(size: 15 * look.scale)).foregroundStyle(Look.body)
        Vitals().padding(.top, 6)
        Spacer(minLength: 0)
        HStack(spacing: 6) {
          if session.pausedAt == nil {
            Button("List", action: openList).buttonStyle(Pill(fill: Look.raised, ink: Look.text)).handGestureShortcut(.primaryAction)
          } else {
            Button("Resume") { trainer.resume() }.buttonStyle(Pill(fill: look.accent, ink: look.onAccent)).handGestureShortcut(.primaryAction)
          }
          Button("End") { ending = true }.buttonStyle(Pill(fill: Look.red.opacity(0.26), ink: Look.red))
        }
      }
      .foot()
    }
    .sheet(isPresented: $ending) { EndView(session: session) }
  }
}

// MARK: - Every exercise

struct ListView: View {
  var session: Session
  var back: () -> Void
  @Environment(Trainer.self) private var trainer
  @Environment(\.look) private var look

  var body: some View {
    ScrollViewReader { scroll in
      ScrollView {
        VStack(spacing: 5) {
          ForEach(Array(session.workout.exercises.enumerated()), id: \.offset) { i, entry in
            let name = session.about(i).name, done = entry.next == nil, here = !session.just && i == session.at
            Button {
              if session.just { trainer.change { $0.tick(i, $1) } } else if !done { trainer.change { $0.jump(to: i, $1) }; back() }
            } label: {
              HStack(spacing: 8) {
                Text(name).font(.system(size: 16 * look.scale, weight: .semibold)).lineLimit(2).multilineTextAlignment(.leading)
                Spacer(minLength: 0)
                if session.just {
                  Image(systemName: done ? "checkmark.circle.fill" : "circle").font(.system(size: 20 * look.scale)).foregroundStyle(done ? look.ink : Look.muted)
                } else {
                  Text("\(entry.done)/\(entry.sets.count)").font(.system(size: 15 * look.scale)).monospacedDigit().foregroundStyle(done ? look.ink : here ? look.soft : Look.muted)
                }
              }
              .padding(.horizontal, 13).padding(.vertical, 10)
              .background(here ? look.accent.opacity(0.2) : Look.card, in: .rect(cornerRadius: 16))
            }
            .buttonStyle(.plain)
            .accessibilityLabel("\(name), \(entry.done) of \(entry.sets.count) sets done")
            .id(i)
          }
        }
        .padding(.horizontal, 2)
      }
      .onAppear { scroll.scrollTo(session.at, anchor: .center) }
    }
  }
}

// MARK: - Time, body and the way out

struct BodyView: View {
  var session: Session
  var back: () -> Void
  @Environment(Trainer.self) private var trainer
  @Environment(Health.self) private var health
  @Environment(\.look) private var look
  @State private var ending = false

  var body: some View {
    TimelineView(.periodic(from: .now, by: 1)) { _ in
      VStack(spacing: 6 * look.scale) {
        HStack(alignment: .firstTextBaseline) {
          Text(Words.clock(session.elapsed(Trainer.now) / 1000)).figures(30 * look.scale)
          Spacer(minLength: 4)
          if !session.just { Text("\(session.workout.doneSets) of \(Words.count(session.workout.allSets, "set"))").font(.system(size: 14 * look.scale)).foregroundStyle(Look.body).lineLimit(1).minimumScaleFactor(0.7) }
        }
        .padding(.horizontal, 8)
        if let heart = health.heart {
          VStack(alignment: .leading, spacing: 5) {
            HStack(alignment: .firstTextBaseline) {
              HStack(spacing: 5) {
                Image(systemName: "heart.fill").font(.system(size: 16 * look.scale)).foregroundStyle(Look.red)
                Text("\(heart)").figures(27 * look.scale)
              }
              .accessibilityElement(children: .ignore).accessibilityLabel("Heart rate \(heart)")
              Spacer()
              if let zone = health.zone { Text("Zone \(zone)").font(.system(size: 15 * look.scale, weight: .semibold)).foregroundStyle(Look.zoneColour(zone, health.zones)) }
            }
            if let zone = health.zone { ZoneBar(zone: zone, of: health.zones) }
            if let calories = health.calories { Text("About \(calories) calories").font(.system(size: 14 * look.scale)).foregroundStyle(Look.muted) }
          }
          .padding(.horizontal, 12).padding(.vertical, 7)
          .background(Look.card, in: .rect(cornerRadius: 20))
        }
        Spacer(minLength: 0)
        HStack(spacing: 6) {
          Button("End") { ending = true }.buttonStyle(Pill(fill: Look.red.opacity(0.26), ink: Look.red))
          Button(session.pausedAt == nil ? "Pause" : "Resume") {
            if session.pausedAt == nil { trainer.pause() } else { trainer.resume(); back() }
          }
          .buttonStyle(Pill(fill: Look.amber.opacity(0.22), ink: Look.amber))
        }
      }
      .foot()
    }
    .sheet(isPresented: $ending) { EndView(session: session) }
    #if DEBUG
    .onAppear { if Demo.ends { ending = true } }
    #endif
  }
}

/// Always asks before a workout ends early.
struct EndView: View {
  var session: Session
  @Environment(Trainer.self) private var trainer
  @Environment(\.look) private var look
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    let done = session.workout.doneSets, left = session.workout.allSets - done
    ScrollView {
      VStack(alignment: .leading, spacing: 6) {
        if session.just {
          let ticked = session.workout.exercises.count { $0.done > 0 }
          title("What should be saved?")
          if ticked > 0 { choice(ticked == 1 ? "The one I ticked" : "The \(ticked) I ticked", look.accent, look.onAccent) { trainer.end(.done) } } else { choice("All \(Words.count(session.workout.exercises.count, "exercise"))", look.accent, look.onAccent) { trainer.end(.all) } }
          choice("Only the time", Look.raised, Look.text) { trainer.end(.time) }
        } else if done == 0 {
          title("No sets done yet")
          choice("Save only the time", Look.raised, Look.text) { trainer.end(.time) }
        } else {
          title(left == 0 ? "Finish workout?" : "Finish early?")
          if left > 0 { Text("\(Words.count(left, "set")) left. The ones you did are kept.").font(.system(size: 14 * look.scale)).foregroundStyle(Look.body).padding(.bottom, 2) }
          choice("Save workout", look.accent, look.onAccent) { trainer.end(.done) }
        }
        choice("Discard", Look.red.opacity(0.26), Look.red) { trainer.discard() }
        choice("Keep going", .clear, Look.body) {}
      }
      .padding(.horizontal, 4)
    }
  }

  private func title(_ words: String) -> some View {
    Text(words).font(.system(size: 19 * look.scale, weight: .semibold)).padding(.horizontal, 4)
  }

  private func choice(_ label: String, _ fill: Color, _ ink: Color, _ act: @escaping () -> Void) -> some View {
    Button(label) {
      dismiss()
      act()
    }
    .buttonStyle(Pill(fill: fill, ink: ink, height: 44, size: 16))
  }
}

// MARK: - Wrist down

/// What's worth seeing at a glance with the screen dimmed. watchOS redraws it about once a second at most.
struct DimView: View {
  var session: Session
  @Environment(Trainer.self) private var trainer
  @Environment(Health.self) private var health
  @Environment(\.look) private var look

  var body: some View {
    TimelineView(.periodic(from: .now, by: 1)) { _ in
      let now = Trainer.now, unit = trainer.plan?.unit ?? "kg"
      let resting = session.rest != nil && !session.just, holding = session.holdFrom != nil
      let clock = session.just ? session.elapsed(now) / 1000 : resting ? (session.restLeft(now) / 1000).rounded(.up) : holding ? max(0, Double(session.holdTarget) - session.held(now)).rounded(.up) : session.elapsed(now) / 1000
      VStack(spacing: 3) {
        Text(Words.clock(clock)).figures(58 * look.scale, .semibold).foregroundStyle(resting ? look.rest : Look.text)
        if !session.just {
          Text(session.exercise.name).lineLimit(1).minimumScaleFactor(0.7)
          Text(Words.set(session.exercise, session.set, unit))
        }
        if let heart = health.heart { Text("\(heart) bpm") }
      }
      .font(.system(size: 16 * look.scale))
      .foregroundStyle(Look.muted)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
    .heading(session.pausedAt != nil ? "Paused" : session.rest != nil && !session.just ? "Rest" : session.workout.title)
  }
}
