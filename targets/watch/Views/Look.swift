import SwiftUI

/// The phone's colours (src/lib/theme.ts), and sizes that shrink on a small watch.
struct Look: Equatable {
  var accent: Color, onAccent: Color, ink: Color, soft: Color, rest: Color, onRest: Color
  /// 1 on a 45 mm watch and up.
  var scale: CGFloat = 1

  static let text = Color(hex: 0xF4F5F7)
  static let body = Color(hex: 0xC5CAD3)
  static let muted = Color(hex: 0x9BA1AC)
  /// A number that is still last time's.
  static let old = Color(hex: 0xB4BAC5)
  static let card = Color(hex: 0x14161B)
  static let raised = Color(hex: 0x22252C)
  static let red = Color(hex: 0xFF8A8A)
  static let amber = Color(hex: 0xFFC857)
  static let coral = Color(hex: 0xFF9B85)
  static let zones = [Color(hex: 0x7DB4FF), Color(hex: 0x5FD3D8), Color(hex: 0x6EE7B7), amber, coral]

  static func named(_ name: String) -> Look {
    func make(_ accent: UInt, _ onAccent: UInt, _ ink: UInt, _ soft: UInt, _ rest: UInt, _ onRest: UInt) -> Look {
      Look(accent: Color(hex: accent), onAccent: Color(hex: onAccent), ink: Color(hex: ink), soft: Color(hex: soft), rest: Color(hex: rest), onRest: Color(hex: onRest))
    }
    switch name {
    case "ember": return make(0xFF6B4A, 0x2B0A03, 0xFF6B4A, 0xFFAE9A, 0x22D3EE, 0x04212A)
    case "ice": return make(0x22D3EE, 0x04212A, 0x22D3EE, 0x8BE9F7, 0xFFC857, 0x2B1D00)
    case "forest": return make(0x047857, 0xFFFFFF, 0x10B981, 0x86D9BC, 0xFFC857, 0x2B1D00)
    case "gold": return make(0xFFC23D, 0x2B1D00, 0xFFC23D, 0xFFDD94, 0x22D3EE, 0x04212A)
    case "blue": return make(0x5C8DFF, 0x03122E, 0x7DA5FF, 0xB0C8FF, 0xFFC857, 0x2B1D00)
    default: return make(0x6EE7B7, 0x04251A, 0x6EE7B7, 0xA7F3D0, 0x7DB4FF, 0x061A33)
    }
  }
}

extension Color {
  init(hex: UInt) {
    self.init(.sRGB, red: Double(hex >> 16 & 0xFF) / 255, green: Double(hex >> 8 & 0xFF) / 255, blue: Double(hex & 0xFF) / 255)
  }
}

extension EnvironmentValues {
  @Entry var look = Look.named("green")
}

/// The big rounded buttons.
struct Pill: ButtonStyle {
  var fill: Color
  var ink: Color
  var height: CGFloat = 48
  var size: CGFloat = 18
  @Environment(\.look) private var look

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(.system(size: size * look.scale, weight: .semibold))
      .lineLimit(1)
      .minimumScaleFactor(0.7)
      .foregroundStyle(ink)
      .padding(.horizontal, 6)
      .frame(maxWidth: .infinity)
      .frame(height: height * look.scale)
      .background(fill, in: .capsule)
      // Also the outline that lights up on a double tap.
      .clipShape(.capsule)
      .contentShape(.capsule)
      .opacity(configuration.isPressed ? 0.7 : 1)
  }
}

extension Text {
  /// Numbers that change in place without jumping about.
  func figures(_ size: CGFloat, _ weight: Font.Weight = .bold) -> some View {
    font(.system(size: size, weight: weight)).monospacedDigit().lineLimit(1).minimumScaleFactor(0.5)
  }
}

/// Heart rate and calories, the only health numbers shown during a set. Nothing at all when Health gives none.
struct Vitals: View {
  @Environment(Health.self) private var health
  @Environment(\.look) private var look

  var body: some View {
    HStack(spacing: 14 * look.scale) {
      if let heart = health.heart {
        HStack(spacing: 4) {
          Image(systemName: "heart.fill").font(.system(size: 11 * look.scale)).foregroundStyle(Look.red)
          Text("\(heart)").fontWeight(.semibold)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Heart rate \(heart)")
      }
      if let calories = health.calories {
        HStack(spacing: 4) {
          Image(systemName: "flame.fill").font(.system(size: 11 * look.scale)).foregroundStyle(Look.amber)
          Text("~\(calories)").fontWeight(.semibold) + Text(" cal").foregroundStyle(Look.body)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("About \(calories) calories")
      }
    }
    .font(.system(size: 15 * look.scale))
    .monospacedDigit()
    .lineLimit(1)
    .foregroundStyle(Look.text)
  }
}

struct ZoneBar: View {
  var zone: Int
  var of: Int

  var body: some View {
    HStack(spacing: 3) {
      ForEach(1...max(1, of), id: \.self) { n in
        Capsule().fill(Look.zoneColour(n, of)).opacity(n == zone ? 1 : 0.24).frame(height: 8)
      }
    }
    .accessibilityHidden(true)
  }
}

private struct Heading: View {
  var words: String
  @Environment(\.look) private var look

  var body: some View {
    Text(words).font(.system(size: 16 * look.scale, weight: .semibold)).lineLimit(1).minimumScaleFactor(0.8).foregroundStyle(look.ink).accessibilityAddTraits(.isHeader)
  }
}

extension Look {
  static func zoneColour(_ zone: Int, _ of: Int) -> Color {
    // Someone can set up more or fewer zones than five.
    of <= 1 ? zones[2] : zones[min(4, max(0, Int((Double(zone - 1) / Double(of - 1) * 4).rounded())))]
  }
}

/// A clock that runs down, or fills up.
struct Ring<Inside: View>: View {
  var part: Double
  var colour: Color
  @ViewBuilder var inside: Inside

  var body: some View {
    ZStack {
      Circle().stroke(Look.raised, lineWidth: 8)
      Circle().trim(from: 0, to: min(1, max(0, part))).stroke(colour, style: StrokeStyle(lineWidth: 8, lineCap: .round)).rotationEffect(.degrees(-90))
      VStack(spacing: 0) { inside }.padding(12)
    }
    .padding(4)
    .aspectRatio(1, contentMode: .fit)
  }
}

extension View {
  /// A title on the clock's own line. The system's sits on a line below it, which a small watch can't spare.
  func heading(_ words: String?, besideButton: Bool = false) -> some View {
    overlay {
      GeometryReader { space in
        let line = space.safeAreaInsets.top
        if let words { Heading(words: words).frame(width: space.size.width * (besideButton ? 0.47 : 0.6), height: line, alignment: .leading).padding(.leading, besideButton ? space.size.width * 0.27 : line * 0.35).offset(y: -line + (besideButton ? 0 : max(0, line - 32) * 0.3)) }
      }
      .allowsHitTesting(false)
    }
  }

  /// The app's glow behind Start and the summary.
  func glow(_ look: Look) -> some View {
    background {
      EllipticalGradient(colors: [look.accent.opacity(0.26), .clear], center: UnitPoint(x: 0.15, y: 0), endRadiusFraction: 0.8).ignoresSafeArea()
    }
  }
}
