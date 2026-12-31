import SwiftUI

/// One question at the end, answered with one tap.
struct EffortView: View {
  @Environment(Trainer.self) private var trainer
  @Environment(\.look) private var look

  var body: some View {
    NavigationStack {
      VStack(spacing: 6) {
        Grid(horizontalSpacing: 6, verticalSpacing: 6) {
          GridRow { answer("Easy", 2, Look.zones[0]); answer("Medium", 5, Look.zones[2]) }
          GridRow { answer("Hard", 8, Look.amber); answer("All out", 10, Look.coral) }
        }
        Button("Skip") { trainer.rate(nil) }.buttonStyle(Pill(fill: .clear, ink: Look.body, height: 38, size: 16))
      }
      .foot()
      .navigationTitle("How hard?")
    }
  }

  /// Scores as the phone reads them: 1 to 3 is easy, to 6 moderate, to 8 hard.
  private func answer(_ label: String, _ score: Int, _ colour: Color) -> some View {
    Button { trainer.rate(score) } label: {
      Text(label).font(.system(size: 18 * look.scale, weight: .semibold)).lineLimit(1).minimumScaleFactor(0.7).foregroundStyle(colour)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(colour.opacity(0.24), in: .rect(cornerRadius: 22))
    }
    .buttonStyle(.plain)
  }
}

struct SummaryView: View {
  var workout: Workout
  @Environment(Trainer.self) private var trainer
  @Environment(Health.self) private var health
  @Environment(\.look) private var look

  var body: some View {
    let minutes = max(1, Int((((workout.finishedAt ?? 0) - workout.startedAt - (workout.pausedMs ?? 0)) / 60_000).rounded()))
    NavigationStack {
      VStack(spacing: 6) {
        HStack(alignment: .firstTextBaseline, spacing: 18) {
          figure(minutes, "min")
          if workout.doneSets > 0 { figure(workout.doneSets, workout.doneSets == 1 ? "set" : "sets") }
          Spacer(minLength: 0)
        }
        .padding(.horizontal, 8)
        if let average = health.average, let highest = health.highest {
          VStack(alignment: .leading, spacing: 3) {
            HeartLine(points: health.line).stroke(Look.coral, style: StrokeStyle(lineWidth: 2.5, lineCap: .round, lineJoin: .round)).frame(maxHeight: 44).accessibilityHidden(true)
            HStack(spacing: 5) {
              Image(systemName: "heart.fill").font(.system(size: 11 * look.scale)).foregroundStyle(Look.red)
              Text("Average \(average), top \(highest)").lineLimit(1).minimumScaleFactor(0.7)
            }
            if let calories = health.calories { Text("About \(calories) calories").foregroundStyle(Look.muted) }
          }
          .font(.system(size: 14 * look.scale))
          .padding(.horizontal, 12).padding(.vertical, 9)
          .frame(maxWidth: .infinity, alignment: .leading)
          .background(Look.card, in: .rect(cornerRadius: 20))
        } else {
          Text("It’s in your History on the phone as soon as the two are close.").font(.system(size: 15 * look.scale)).foregroundStyle(Look.body).frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 8)
        }
        Spacer(minLength: 0)
        Button("Done") { trainer.home() }.buttonStyle(Pill(fill: look.accent, ink: look.onAccent, height: 46)).handGestureShortcut(.primaryAction)
      }
      .foot()
      .glow(look)
      .navigationTitle { Text("Saved").foregroundStyle(look.ink) }
    }
  }

  private func figure(_ n: Int, _ word: String) -> some View {
    HStack(alignment: .firstTextBaseline, spacing: 4) {
      Text("\(n)").figures(26 * look.scale)
      Text(word).font(.system(size: 14 * look.scale)).foregroundStyle(Look.body)
    }
  }
}

/// Heart rate from start to end, smoothed to about as many points as fit.
struct HeartLine: Shape {
  var points: [Double]

  func path(in rect: CGRect) -> Path {
    let size = max(1, points.count / 40)
    let means = stride(from: 0, to: points.count, by: size).map { from in
      let part = points[from..<min(points.count, from + size)]
      return part.reduce(0, +) / Double(part.count)
    }
    guard means.count > 1, let low = means.min(), let high = means.max() else { return Path() }
    return Path { path in
      for (i, value) in means.enumerated() {
        let at = CGPoint(x: rect.minX + rect.width * Double(i) / Double(means.count - 1), y: rect.maxY - rect.height * (value - low) / max(1, high - low))
        if i == 0 { path.move(to: at) } else { path.addLine(to: at) }
      }
    }
  }
}
