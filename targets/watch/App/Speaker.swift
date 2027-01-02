import AVFoundation

/// Says the rest countdown, through the headphones if the watch has any and its own speaker if not.
/// Music playing on the watch gets quieter for it and comes back after. With the wrist down this only works during an
/// Apple workout session, and with the audio background mode in Info.plist.
/// An actor, because waking up headphones can take a moment and mustn't hold up the screen.
actor Speaker {
  private var loaded: (voice: String, players: [RestLine: AVAudioPlayer])?
  /// Goes up with every line and every hush, so a line that was cut off doesn't end the next one.
  private var turn = 0

  /// Loads both of a voice's lines, so they start on time. Only one voice is kept.
  func ready(_ voice: String) {
    guard loaded?.voice != voice else { return }
    var players: [RestLine: AVAudioPlayer] = [:]
    for line in RestLine.allCases {
      guard let url = Bundle.main.url(forResource: "rest_\(voice)_\(line.rawValue)", withExtension: "m4a") else { continue }
      players[line] = try? AVAudioPlayer(contentsOf: url)
    }
    loaded = (voice, players)
  }

  /// False when it couldn't be heard, such as during a phone call. The buzz at the end of the rest comes either way.
  @discardableResult
  func say(_ line: RestLine, _ voice: String) async -> Bool {
    hush()
    ready(voice)
    guard let player = loaded?.players[line] else { return false }
    let mine = turn
    let audio = AVAudioSession.sharedInstance()
    do {
      try audio.setCategory(.playback, options: .duckOthers)
      try audio.setActive(true)
    } catch {
      return false
    }
    player.currentTime = 0
    let playing = player.play()
    try? await Task.sleep(for: .seconds(playing ? player.duration + 0.2 : 0))
    if mine == turn { quieten() }
    return playing
  }

  func hush() {
    turn += 1
    guard let player = loaded?.players.values.first(where: \.isPlaying) else { return }
    player.stop()
    quieten()
  }

  /// Gives the music its volume back.
  private func quieten() {
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
  }
}
