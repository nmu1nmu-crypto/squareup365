import Foundation

/// Numbers and words, written the way the phone does (src/lib/format.ts).
enum Words {
  static let lb = 2.2046226218

  static func plain(_ x: Double) -> String {
    x == x.rounded() ? String(Int(x)) : String(format: "%g", x)
  }

  /// kg to the nearest 0.25, lb to the nearest 0.5.
  static func weight(_ kg: Double, _ unit: String) -> String {
    unit == "kg" ? plain((kg * 4).rounded() / 4) : plain((kg * lb * 2).rounded() / 2)
  }

  static func unit(_ e: Exercise, _ unit: String) -> String { e.each == true ? "\(unit) each" : unit }

  /// "0:48", "14:26", "1:02:10"
  static func clock(_ seconds: Double) -> String {
    let s = max(0, Int(seconds))
    let rest = String(format: "%02d", s % 60)
    return s >= 3600 ? "\(s / 3600):\(String(format: "%02d", s % 3600 / 60)):\(rest)" : "\(s / 60):\(rest)"
  }

  /// "45 s", "10 min", "1:30 min"
  static func duration(_ seconds: Int) -> String {
    if seconds < 60 { return "\(seconds) s" }
    return seconds % 60 == 0 ? "\(seconds / 60) min" : "\(clock(Double(seconds))) min"
  }

  static func count(_ n: Int, _ word: String) -> String { "\(n) \(word)\(n == 1 ? "" : "s")" }

  static func repsUnit(_ e: Exercise, _ reps: Int) -> String {
    let word = e.steps == true ? "step" : "rep"
    return (reps == 1 ? word : word + "s") + (e.sides == true ? " a side" : "")
  }

  /// "60 kg × 8", "12 reps", "hold for 45 s"
  static func set(_ e: Exercise, _ s: Workout.Entry.Set, _ unit: String) -> String {
    if e.timed == .hold { return "hold for \(duration(s.reps))" }
    if e.timed == .cardio { return duration(s.reps) }
    if e.weighted == true, s.kg > 0 { return "\(weight(s.kg, unit)) \(unit) × \(s.reps)" }
    return "\(s.reps) \(repsUnit(e, s.reps))"
  }

  /// "3 sets of 8, 60 kg", for an exercise that's coming up.
  static func sets(_ e: Exercise, _ entry: Workout.Entry, _ unit: String) -> String {
    let left = entry.sets.filter { !$0.done }
    guard let first = left.first else { return "Done" }
    let n = count(left.count, e.timed == .hold ? "hold" : e.timed == .cardio ? "round" : "set")
    if e.timed != nil { return left.count == 1 ? duration(first.reps) : "\(n) of \(duration(first.reps))" }
    let kg = e.weighted == true && first.kg > 0 ? ", \(weight(first.kg, unit)) \(self.unit(e, unit))" : ""
    return "\(n) of \(first.reps)\(kg)"
  }

  /// The next weight up or down. Only ones they own, where the phone knows which those are.
  static func nudge(_ kg: Double, by turns: Int, _ e: Exercise, _ unit: String) -> Double {
    if let rack = e.rack, !rack.isEmpty {
      let near = rack.indices.min { abs(rack[$0] - kg) < abs(rack[$1] - kg) }!
      // From between two of them, one step goes to the nearest in that direction.
      let between = abs(rack[near] - kg) > 0.05
      let start = between && turns > 0 && rack[near] > kg ? near - 1 : between && turns < 0 && rack[near] < kg ? near + 1 : near
      return rack[min(rack.count - 1, max(0, start + turns))]
    }
    let step = max(0.25, e.step ?? 2.5)
    let shown = unit == "kg" ? kg : kg * lb
    // From an odd number, the first step lands on the usual ones.
    let whole = turns > 0 ? (shown / step + 0.001).rounded(.down) : (shown / step - 0.001).rounded(.up)
    let next = max(0, (whole + Double(turns)) * step)
    return unit == "kg" ? next : next / lb
  }

  /// Five seconds at a time for holds, thirty for short rounds and a minute for steady cardio.
  static func nudge(_ reps: Int, by turns: Int, _ e: Exercise) -> Int {
    let step = e.timed == nil ? 1 : e.timed == .hold ? 5 : e.short == true ? 5 : 60
    guard step > 1 else { return max(1, reps + turns) }
    let whole = turns > 0 ? reps / step : (reps + step - 1) / step
    return max(step, (whole + turns) * step)
  }
}
