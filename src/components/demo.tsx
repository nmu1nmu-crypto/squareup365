import { useEventListener } from 'expo';
import { Image } from 'expo-image';
import { useIsFocused } from 'expo-router';
import { useVideoPlayer, VideoView, type VideoViewProps } from 'expo-video';
import { useEffect, useState } from 'react';
import { Animated, AppState, Easing, Pressable, StyleSheet, View } from 'react-native';
import { BODY_PART_LABEL, type Effort, type Exercise } from '@/data/exercises';
import { mediaFor } from '@/data/media';
import { OWN } from '@/data/media.generated';
import { useReducedMotion } from '@/lib/hooks';
import { useFile } from '@/lib/offline-media';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { Icon } from './icon';
import { Bar, Card, Row, T } from './ui';

export function useMedia(exerciseId: string) {
  const body = useStore((s) => s.profile?.body ?? 'male');
  const t = useTheme();
  return { ...mediaFor(exerciseId, body, t.name), body };
}

/** Still image of the exercise, the general figure for one you made yourself, or a placeholder until its clip has been added. */
export function Poster({ exercise, compact, whole }: { exercise: Exercise; compact?: boolean; whole?: boolean }) {
  const t = useTheme();
  const media = useMedia(exercise.id);
  const { body } = media;
  const poster = exercise.custom ? OWN[`${body}/${t.name}`] : media.poster;
  if (poster) return <Image source={poster} contentFit={whole ? 'contain' : 'cover'} style={StyleSheet.absoluteFill} accessibilityLabel={exercise.custom ? `${body} figure for your exercise ${exercise.name}` : `${body} figure doing the ${exercise.name.toLowerCase()}`} />;
  return (
    <View style={[StyleSheet.absoluteFill, styles.placeholder, { backgroundColor: t.inset }]}>
      <Icon name="figure" size={compact ? 26 : 44} color={t.outline} />
      {!compact && <T v="label" tone="muted">Demo coming soon</T>}
    </View>
  );
}

/** Looping demo for the chosen body and theme. Tap to pause. */
export function Demo({ exercise }: { exercise: Exercise }) {
  const { clip, body } = useMedia(exercise.id);
  const { uri, failed, retry } = useFile(clip);
  return (
    <View style={styles.demo}>
      <Poster exercise={exercise} whole />
      {uri !== null && <Clip key={uri} clip={uri} label={`${body} figure doing the ${exercise.name.toLowerCase()}`} />}
      {clip !== null && uri === null && (
        <Pressable accessibilityRole="button" accessibilityLabel={failed ? 'Couldn’t load the clip. Try again' : 'Loading the clip'} disabled={!failed} onPress={retry} style={[StyleSheet.absoluteFill, styles.status]}>
          <View style={styles.pill}>
            <T v="label" style={{ color: '#F4F5F7' }}>{failed ? 'Couldn’t load the clip. Tap to try again.' : 'Loading the clip…'}</T>
          </View>
        </Pressable>
      )}
    </View>
  );
}

/** The clip on a loop, silent, while `on` is true and its screen is the one showing. Other apps' music carries on. `fromStart` takes it back to the beginning each time it stops. */
function useLoop(clip: string, on: boolean, fromStart = false) {
  const showing = useIsFocused() && on;
  const player = useVideoPlayer(clip, (p) => {
    p.loop = true;
    p.muted = true;
    p.audioMixingMode = 'mixWithOthers';
  });
  useEffect(() => {
    if (!showing) {
      player.pause();
      if (fromStart) player.seekBy(-player.currentTime);
      return;
    }
    player.play();
    // The system pauses clips when the app is left or the phone is locked, and doesn't start them again.
    const sub = AppState.addEventListener('change', (state) => state === 'active' && player.play());
    return () => sub.remove();
  }, [player, showing, fromStart]);
  return player;
}

/**
 * A clip that leaves taps to what is under it. On Android the video copies each touch to React Native with its position
 * measured from the video's own corner, so a finger that slides a little seems to have left the button and the tap is
 * dropped. Its own pointerEvents doesn't stop that, but a view around it does.
 */
function Picture(props: VideoViewProps) {
  return (
    <View pointerEvents="none" collapsable={false} style={StyleSheet.absoluteFill}>
      <VideoView nativeControls={false} playsInline style={styles.video} {...props} />
    </View>
  );
}

function Clip({ clip, label }: { clip: string; label: string }) {
  const reduced = useReducedMotion();
  const [playing, setPlaying] = useState(false);
  /** Null until someone taps play or pause. */
  const [chosen, setChosen] = useState<boolean | null>(null);
  const on = chosen ?? !reduced;
  const player = useLoop(clip, on);
  useEventListener(player, 'playingChange', (e) => setPlaying(e.isPlaying));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${playing ? 'Pause' : 'Play'} demo`}
      onPress={() => {
        setChosen(!playing);
        if (!playing) player.play();
      }}
      style={StyleSheet.absoluteFill}>
      <Picture player={player} contentFit="contain" />
      {!playing && !on && (
        <View style={styles.playBadge}>
          <Icon name="play" size={26} color="#F4F5F7" />
        </View>
      )}
    </Pressable>
  );
}

/**
 * The exercise moving by itself, for places where a tap does something else. It is the still picture until the clip is on
 * this device, and stays that way with Reduce Motion on. `paused` holds it at the start of the move. `asked` is for when
 * someone tapped to see it: then it plays whatever else is going on.
 */
export function MovingPoster({ exercise, compact, whole, paused = false, asked = false }: { exercise: Exercise; compact?: boolean; whole?: boolean; paused?: boolean; asked?: boolean }) {
  const { clip } = useMedia(exercise.id);
  const { uri } = useFile(clip);
  const reduced = useReducedMotion();
  return (
    <>
      <Poster exercise={exercise} compact={compact} whole={whole} />
      {uri !== null && (asked || !reduced) && <Loop key={uri} clip={uri} whole={whole} paused={paused && !asked} />}
    </>
  );
}

function Loop({ clip, whole, paused }: { clip: string; whole?: boolean; paused: boolean }) {
  const player = useLoop(clip, !paused, true);
  // Android's default surface ignores rounded corners and blending.
  return <Picture player={player} contentFit={whole ? 'contain' : 'cover'} surfaceType="textureView" accessible={false} />;
}

export function TempoGuide({ exercise }: { exercise: Exercise }) {
  const t = useTheme();
  const reduced = useReducedMotion();
  const { lower, pause, lift } = exercise.tempo;
  const total = lower + pause + lift;
  const [width, setWidth] = useState(0);
  const [x] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced || !width) return;
    x.setValue(0);
    const loop = Animated.loop(Animated.timing(x, { toValue: 1, duration: total * 1000, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [reduced, total, width, x]);

  return (
    <Card style={{ gap: 10, paddingVertical: 14 }}>
      <Row>
        <T v="label" tone="soft">Lower {lower}s</T>
        <T v="label" tone="soft">Pause {pause}s</T>
        <T v="label" tone="soft">{exercise.liftWord} {lift}s</T>
      </Row>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width - 16)} style={{ height: 16, justifyContent: 'center' }}>
        <Bar fraction={lower / total} color={t.outline} height={6} />
        <Animated.View style={{ position: 'absolute', width: 16, height: 16, borderRadius: 8, backgroundColor: t.accent, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, Math.max(0, width)] }) }] }} />
      </View>
    </Card>
  );
}

const EFFORT: Record<Effort, { label: string; fraction: number }> = {
  main: { label: 'Main', fraction: 1 },
  strong: { label: 'Strong', fraction: 0.65 },
  light: { label: 'Light', fraction: 0.35 },
};

export function MuscleMap({ exercise }: { exercise: Exercise }) {
  const t = useTheme();
  const { map, body } = useMedia(exercise.id);
  const { uri, failed, retry } = useFile(map);
  return (
    <View style={{ gap: 16 }}>
      {map !== null && (
        <View style={styles.map}>
          {uri !== null ? (
            <Image source={uri} contentFit="contain" style={StyleSheet.absoluteFill} accessibilityLabel={`${body} muscle map with ${exercise.muscles.map((m) => m.name.toLowerCase()).join(', ')} highlighted`} />
          ) : (
            failed && (
              <Pressable accessibilityRole="button" onPress={retry} style={[StyleSheet.absoluteFill, styles.placeholder]}>
                <T v="label" style={{ color: '#F4F5F7' }}>Couldn’t load the muscle map. Tap to try again.</T>
              </Pressable>
            )
          )}
        </View>
      )}
      <View style={{ gap: 14 }}>
        {exercise.muscles.map((m) => (
          <View key={m.name} style={{ gap: 5 }}>
            <Row>
              <T v="small" tone="text">{m.name}</T>
              <T v="small" tone="muted">{EFFORT[m.effort].label}</T>
            </Row>
            <Bar fraction={EFFORT[m.effort].fraction} color={m.effort === 'main' ? t.accent : m.effort === 'strong' ? t.soft : t.outline} height={6} />
          </View>
        ))}
      </View>
    </View>
  );
}

export const partsOf = (e: Exercise) => [...new Set(e.muscles.map((m) => BODY_PART_LABEL[m.part]))].join(' · ');

const styles = StyleSheet.create({
  demo: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000', borderRadius: 24, overflow: 'hidden' },
  // The web <video> ignores inset-only sizing and falls back to its natural height.
  video: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  placeholder: { alignItems: 'center', justifyContent: 'center', gap: 10 },
  status: { justifyContent: 'flex-end', alignItems: 'center', padding: 12 },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: 'rgba(7,8,10,0.7)' },
  playBadge: { position: 'absolute', left: '50%', top: '50%', width: 60, height: 60, marginLeft: -30, marginTop: -30, borderRadius: 30, backgroundColor: 'rgba(7,8,10,0.7)', alignItems: 'center', justifyContent: 'center' },
  map: { width: '100%', height: 240, borderRadius: 14, overflow: 'hidden', backgroundColor: '#000' },
});
