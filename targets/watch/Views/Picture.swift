import SwiftUI
import UIKit

/// An exercise's picture in the person's body and colour.
struct Picture: View {
  var id: String
  var name: String
  @Environment(Trainer.self) private var trainer

  var body: some View {
    let plan = trainer.plan
    if let image = Pictures.image(id, body: plan?.body ?? "male", theme: plan?.theme ?? "green") {
      Image(uiImage: image).resizable().scaledToFit().accessibilityLabel(name)
    }
  }
}

/// The app carries one set of pictures, in ember, and turns them into the other colours the way scripts/sync-media.mjs does.
@MainActor
enum Pictures {
  private static let made = NSCache<NSString, UIImage>()

  /// How much of red, green and blue goes into each. Every row adds up to 1, so greys stay grey.
  private static let mix: [String: [Float]] = [
    "green": [-0.207, 0.672, 0.535, 0.581, 0.468, -0.049, 0.198, 0.922, -0.12],
    "ice": [-0.355, 1.022, 0.333, 0.572, 0.257, 0.171, 0.638, 1.03, -0.668],
    "forest": [-0.337, 0.015, 1.322, 0.232, 0.753, 0.015, 0.08, 0.292, 0.628],
    "gold": [0.945, 0.17, -0.115, 0.58, 0.414, 0.006, -0.023, 0.082, 0.941],
    "blue": [0.061, 0.144, 0.795, 0.207, 0.783, 0.01, 0.944, 0.192, -0.136],
  ]

  static func image(_ id: String, body: String, theme: String) -> UIImage? {
    let key = "\(id) \(body) \(theme)" as NSString
    if let ready = made.object(forKey: key) { return ready }
    // One they made themselves has the general figure.
    let file = Bundle.main.path(forResource: "\(id)-\(body)", ofType: "jpg") ?? Bundle.main.path(forResource: "own-exercise-\(body)", ofType: "jpg")
    guard let file, let plain = UIImage(contentsOfFile: file) else { return nil }
    let image = mix[theme].flatMap { recolour(plain, $0) } ?? plain
    made.setObject(image, forKey: key)
    return image
  }

  private static func recolour(_ image: UIImage, _ m: [Float]) -> UIImage? {
    guard let source = image.cgImage else { return nil }
    let (w, h) = (source.width, source.height)
    var pixels = [UInt8](repeating: 0, count: w * h * 4)
    return pixels.withUnsafeMutableBytes { raw -> UIImage? in
      guard let context = CGContext(data: raw.baseAddress, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return nil }
      context.draw(source, in: CGRect(x: 0, y: 0, width: w, height: h))
      let p = raw.bindMemory(to: UInt8.self)
      for i in stride(from: 0, to: w * h * 4, by: 4) {
        let (r, g, b) = (Float(p[i]), Float(p[i + 1]), Float(p[i + 2]))
        p[i] = UInt8(min(255, max(0, m[0] * r + m[1] * g + m[2] * b)))
        p[i + 1] = UInt8(min(255, max(0, m[3] * r + m[4] * g + m[5] * b)))
        p[i + 2] = UInt8(min(255, max(0, m[6] * r + m[7] * g + m[8] * b)))
      }
      return context.makeImage().map { UIImage(cgImage: $0) }
    }
  }
}
