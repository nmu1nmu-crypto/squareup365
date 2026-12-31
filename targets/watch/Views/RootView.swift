import SwiftUI

struct RootView: View {
  @Environment(Trainer.self) private var trainer

  var body: some View {
    GeometryReader { space in
      Group {
        switch trainer.stage {
        case .home: HomeView()
        case .training: if let session = trainer.session { TrainingView(session: session) }
        case .effort: EffortView()
        case .summary: if let saved = trainer.saved { SummaryView(workout: saved) }
        }
      }
      .environment(\.look, look(space.size.width))
      .tint(look(space.size.width).ink)
    }
  }

  private func look(_ width: CGFloat) -> Look {
    var look = Look.named(trainer.plan?.theme ?? "green")
    look.scale = min(1, max(0.8, width / 198))
    return look
  }
}

/// Opens on the next session, with one tap to start it. The other routines are below.
struct HomeView: View {
  @Environment(Trainer.self) private var trainer
  @Environment(\.look) private var look

  var body: some View {
    NavigationStack {
      ScrollView {
        if let menu = trainer.menu {
          VStack(spacing: 8) {
            if let first = menu.first { Hero(card: first, label: menu.label) } else if let instead = menu.instead { note(instead, menu.others.isEmpty ? "Make one in squareUpGym on your iPhone." : nil) }
            ForEach(menu.others) { row in
              Button { trainer.start(row.card) } label: {
                HStack(alignment: .firstTextBaseline) {
                  Text(row.card.title).font(.system(size: 17 * look.scale, weight: .semibold)).lineLimit(2).multilineTextAlignment(.leading)
                  Spacer(minLength: 6)
                  Text(row.note.isEmpty ? "\(row.card.minutes) min" : row.note).font(.system(size: 14 * look.scale)).foregroundStyle(Look.body)
                }
                .padding(.horizontal, 14).padding(.vertical, 13)
                .background(Look.card, in: .rect(cornerRadius: 20))
              }
              .buttonStyle(.plain)
              .accessibilityHint("Starts it")
            }
          }
          .padding(.horizontal, 2)
        } else {
          note("Open squareUpGym on your iPhone", "Your routines come across by themselves.")
        }
      }
      .navigationTitle { Text("squareUpGym").foregroundStyle(look.ink) }
      .glow(look)
    }
  }

  private func note(_ title: String, _ detail: String?) -> some View {
    VStack(alignment: .leading, spacing: 4) {
      Text(title).font(.system(size: 20 * look.scale, weight: .bold))
      if let detail { Text(detail).font(.system(size: 15 * look.scale)).foregroundStyle(Look.body) }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(12)
  }

  private struct Hero: View {
    var card: Plan.Card
    var label: String
    @Environment(Trainer.self) private var trainer
    @Environment(\.look) private var look

    var body: some View {
      VStack(alignment: .leading, spacing: 1) {
        Text(label).font(.system(size: 14 * look.scale, weight: .semibold)).foregroundStyle(look.ink)
        Text(card.title).font(.system(size: 26 * look.scale, weight: .bold)).lineLimit(2).minimumScaleFactor(0.7)
        Text("\(Words.count(card.items.count, "exercise")), \(card.minutes) min").font(.system(size: 14 * look.scale)).foregroundStyle(Look.body)
        if let easier = trainer.easier {
          Text(easier).font(.system(size: 14 * look.scale)).foregroundStyle(Look.amber).padding(.top, 3).fixedSize(horizontal: false, vertical: true)
        }
        Button { trainer.start(card) } label: { Label("Start", systemImage: "play.fill") }
          .buttonStyle(Pill(fill: look.accent, ink: look.onAccent))
          .handGestureShortcut(.primaryAction)
          .padding(.top, 8)
      }
      .padding(11)
      .background(Look.card.opacity(0.82), in: .rect(cornerRadius: 24))
    }
  }
}
