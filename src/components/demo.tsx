import { useEventListener } from 'expo';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { BODY_PART_LABEL, type Effort, type Exercise } from '@/data/exercises';
import { mediaFor } from '@/data/media';
import { useReducedMotion } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { Icon } from './icon';
import { Bar, Card, Row, T } from './ui';

export function useMedia(exerciseId: string) {
  const body = useStore((s) => s.profile?.body ?? 'male');
  const t = useTheme();
  return { ...mediaFor(exerciseId, body, t.name), body };
}

/** Still image of the exercise, or a placeholder until its clip has been added. */
export function Poster({ exercise, compact }: { exercise: Exercise; compact?: boolean }) {
  const t = useTheme();
  const { poster, body } = useMedia(exercise.id);
  if (poster) return <Image source={poster} contentFit="cover" style={StyleSheet.absoluteFill} accessibilityLabel={`${body} figure doing the ${exercise.name.toLowerCase()}`} />;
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
  return (
    <View style={styles.demo}>
      <Poster exercise={exercise} />
      {clip !== null && <Clip key={`${clip}`} clip={clip} label={`${body} figure doing the ${exercise.name.toLowerCase()}`} />}
    </View>
  );
}

function Clip({ clip, label }: { clip: number; label: string }) {
  const reduced = useReducedMotion();
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const player = useVideoPlayer(clip, (p) => {
    p.loop = true;
    p.muted = true;
    p.audioMixingMode = 'mixWithOthers';
  });
  useEventListener(player, 'playingChange', (e) => setPlaying(e.isPlaying));
  useEffect(() => {
    if (reduced) player.pause();
    else player.play();
  }, [player, reduced]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${playing ? 'Pause' : 'Play'} demo`}
      onPress={() => {
        setPaused(playing);
        if (playing) player.pause();
        else player.play();
      }}
      style={StyleSheet.absoluteFill}>
      <VideoView player={player} nativeControls={false} contentFit="cover" playsInline style={StyleSheet.absoluteFill} pointerEvents="none" />
      {!playing && (paused || reduced) && (
        <View style={styles.playBadge}>
          <Icon name="play" size={26} color="#F4F5F7" />
        </View>
      )}
    </Pressable>
  );
}

export function TempoGuide({ exercise }: { exercise: Exercise }) {
  const t = useTheme();
  const reduced = useReducedMotion();
  const { lower, pause, lift } = exercise.tempo;
  const total = lower + pause + lift;
  const [width, setWidth] = useState(0);
  const x = useRef(new Animated.Value(0)).current;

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
  return (
    <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
      {map !== null && (
        <View style={styles.map}>
          <Image source={map} contentFit="contain" style={StyleSheet.absoluteFill} accessibilityLabel={`${body} muscle map with ${exercise.muscles.map((m) => m.name.toLowerCase()).join(', ')} highlighted`} />
        </View>
      )}
      <View style={{ flex: 1, gap: 14 }}>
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
  placeholder: { alignItems: 'center', justifyContent: 'center', gap: 10 },
  playBadge: { position: 'absolute', left: '50%', top: '50%', width: 60, height: 60, marginLeft: -30, marginTop: -30, borderRadius: 30, backgroundColor: 'rgba(7,8,10,0.7)', alignItems: 'center', justifyContent: 'center' },
  map: { width: 150, height: 200, borderRadius: 14, overflow: 'hidden', backgroundColor: '#000' },
});
