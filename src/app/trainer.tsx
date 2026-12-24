import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BodyMap } from '@/components/body-map';
import { HealthMore } from '@/components/health-more';
import { Button, Card, Columns, Field, LinkRow, Picks, Row, Screen, Segmented, T } from '@/components/ui';
import { BODY_PART_LABEL, BODY_PARTS, getExercise, type BodyPart } from '@/data/exercises';
import { dose, loadLabel, plural } from '@/lib/format';
import { useReadiness } from '@/lib/health-sync';
import { toExercise } from '@/lib/library';
import { GOALS, goalOf, PLACES } from '@/lib/options';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { buildSession, overdue, partLevels, PRESETS, readRequest, recentSets, TRAINER_NAME, type Energy } from '@/lib/trainer';
import { suggest } from '@/lib/training';
import type { Goal } from '@/lib/types';

const MINUTES = [15, 30, 45, 60];
const ENERGY: { value: Energy; label: string }[] = [
  { value: 'low', label: 'Tired' },
  { value: 'normal', label: 'Fine' },
  { value: 'high', label: 'Fresh' },
];
const EXAMPLES = ['Full body, half an hour', '20 minutes of HIIT, no gym', 'Quick arms at home', 'Chest and back, 45 minutes, feeling fresh'];
const PART_OPTIONS = BODY_PARTS.map((value) => ({ value, label: BODY_PART_LABEL[value] }));

/** Five questions, one session: which muscles, what for, how long, how fresh, and where. */
export default function Trainer() {
  const t = useTheme();
  // Which of the New routine choices opened this. With none, it shows everything.
  const { way } = useLocalSearchParams<{ way?: 'pick' | 'muscles' | 'say' }>();
  const picking = way === 'pick';
  const telling = way === 'say';
  const profile = useStore((s) => s.profile)!;
  const workouts = useStore((s) => s.workouts);
  const custom = useStore((s) => s.customExercises);
  const active = useStore((s) => s.active);
  const { start, createRoutine, updateProfile } = useStore.getState();
  const due = useMemo(() => overdue(workouts), [workouts]);
  const hasHistory = workouts.some((w) => w.finishedAt && !w.deletedAt);
  const [parts, setParts] = useState<BodyPart[]>(hasHistory && !picking ? due : PRESETS[0].parts);
  const [minutes, setMinutes] = useState(picking ? (profile.minutes ?? 45) : 30);
  // For today only. The goal in the profile stays as it is.
  const [goal, setGoal] = useState<Goal>(profile.goal);
  const [picked, setEnergy] = useState<Energy | null>(null);

  // A short night or a raised resting heart rate suggests an easier session, until the person says how they feel.
  const recovery = useReadiness();
  const energy: Energy = picked ?? (recovery?.easy ? 'low' : 'normal');

  const [words, setWords] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [heard, setHeard] = useState<string | null>(null);

  const listen = (said = words) => {
    const r = readRequest(said);
    if (r.parts) setParts(r.parts);
    if (r.goal) setGoal(r.goal);
    if (r.minutes) setMinutes(r.minutes);
    if (r.energy) setEnergy(r.energy);
    if (r.place) updateProfile({ place: r.place });
    const got = [
      r.parts?.map((p) => BODY_PART_LABEL[p].toLowerCase()).join(', '),
      r.goal && (r.goal === 'hiit' ? 'HIIT' : goalOf(r.goal).label.toLowerCase()),
      r.minutes && `${r.minutes} minutes`,
      r.energy && `feeling ${ENERGY.find((e) => e.value === r.energy)!.label.toLowerCase()}`,
      r.place && { gym: 'at the gym', home: 'at home', travel: 'travelling' }[r.place],
    ].filter(Boolean);
    setHeard(got.length ? `Got it: ${got.join(', ')}.` : 'I didn’t catch a muscle, a time or how you feel. Try “30 minutes, chest and back”.');
    if (got.length) {
      setWords('');
      setUnderstood(true);
    }
  };

  const own = useMemo(() => custom.filter((c) => !c.deletedAt).map(toExercise), [custom]);
  const session = useMemo(() => (parts.length ? buildSession({ parts, minutes, energy, goal }, profile, workouts, own) : null), [parts, minutes, energy, goal, profile, workouts, own]);
  const recent = useMemo(() => recentSets(workouts), [workouts]);
  const toggle = (p: BodyPart) => setParts((now) => (now.includes(p) ? now.filter((x) => x !== p) : [...now, p]));

  const presets = [...(hasHistory ? [{ label: 'What’s due', parts: due }] : []), ...PRESETS];
  const same = (a: BodyPart[], b: BodyPart[]) => a.length === b.length && a.every((p) => b.includes(p));

  const ready = !!session && (!telling || understood);

  const summary = (
    <Card>
      {session ? (
        <>
          <Row style={{ alignItems: 'baseline' }}>
            <T v="heading" header style={{ flex: 1 }}>{session.title}</T>
            <T v="small" tone="muted">about {session.minutes} min</T>
          </Row>
          <T v="small">{session.note}</T>
          {session.items.map((i) => {
            const ex = getExercise(i.exerciseId)!;
            const s = suggest(ex, i.reps, workouts, profile);
            return (
              <View key={i.exerciseId} style={[styles.line, { borderColor: t.line }]}>
                <T v="strong">{ex.name}</T>
                <T v="small">{dose(ex, i.sets, s.reps)} · {loadLabel(ex, s.kg, profile.unit, i.sets)}</T>
                <T v="small" tone="muted">{session.why[i.exerciseId]}</T>
              </View>
            );
          })}
        </>
      ) : (
        <T>{parts.length ? 'Nothing in the library works these muscles with your equipment here. Pick another muscle or change your equipment.' : 'Pick at least one muscle.'}</T>
      )}
    </Card>
  );

  return (
    <Screen
      footer={
        <Row>
          <Button kind="quiet" label="Save" disabled={!ready} style={{ flex: 1 }} onPress={() => session && router.push({ pathname: '/routine/[id]', params: { id: createRoutine({ title: session.title, items: session.items, restSeconds: session.restSeconds, from: 'gympal' }) } })} />
          <Button
            icon="play"
            label={active ? 'Finish your current workout first' : 'Start'}
            disabled={!ready || !!active}
            style={{ flex: 2 }}
            onPress={() => {
              if (!session) return;
              start({ ...session, routineId: 'trainer' });
              router.dismissTo('/');
            }}
          />
        </Row>
      }>
      <View style={{ gap: 4 }}>
        <T v="title" header>{picking ? 'Here’s your workout' : telling ? 'What do you fancy?' : 'What are we working on?'}</T>
        <T>{picking ? `${TRAINER_NAME} picked this from your goal${hasHistory ? ', your equipment and what you’ve trained least' : ' and your equipment'}. Start it, or save it and change anything.` : telling ? 'Tell me the muscles or your goal, how long you’ve got and how you feel.' : `Tap the muscles. ${TRAINER_NAME} fits the rest around your time, energy and equipment.`}</T>
      </View>
      {(way === undefined || telling) && (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Field label="Say what you want" autoFocus={telling} placeholder={telling ? '20 minutes, legs, tired' : 'Or say it: 20 minutes, legs, tired'} value={words} onChangeText={setWords} onSubmitEditing={() => listen()} returnKeyType="go" maxLength={200} style={{ flex: 1, minWidth: 0 }} />
          <Button label="Go" disabled={!words.trim()} onPress={() => listen()} style={{ minHeight: 50 }} />
        </View>
      )}
      {heard && <T v="small" tone="soft">{heard}</T>}
      {telling && !understood ? (
        <View style={{ gap: 8 }}>
          <T v="strong">Or try one of these</T>
          {EXAMPLES.map((e) => <Button key={e} kind="quiet" label={e} onPress={() => listen(e)} />)}
        </View>
      ) : picking || telling ? (
        <Columns>
          <Card style={{ backgroundColor: '#000' }}>
            <BodyMap levels={partLevels(session?.items ?? [])} height={230} />
          </Card>
          <>
            {summary}
            <Button kind="quiet" icon="edit" label="Change muscles, goal, time or energy" onPress={() => router.setParams({ way: 'muscles' })} />
          </>
        </Columns>
      ) : (
        <Columns>
          <>
            <Card style={{ backgroundColor: '#000' }}>
              <BodyMap levels={Object.fromEntries(parts.map((p) => [p, 1]))} onToggle={toggle} height={330} />
            </Card>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {presets.map((p) => <Button key={p.label} kind={same(p.parts, parts) ? 'primary' : 'quiet'} label={p.label} onPress={() => setParts(p.parts)} style={{ minHeight: 44, paddingHorizontal: 14 }} />)}
            </View>
            <Picks label="Muscles" options={PART_OPTIONS} chosen={parts} onToggle={toggle} />
          </>
          <>
            <T v="strong">What’s today for?</T>
            <Segmented tight label="Goal" options={GOALS} value={goal} onChange={setGoal} />
            <T v="small">{goalOf(goal).detail} {goal === profile.goal ? 'This is the goal in your profile.' : `Just for today. Your profile stays on ${goalOf(profile.goal).label}.`}</T>
            <T v="strong">How long have you got?</T>
            <Segmented label="Time" options={[...new Set([...MINUTES, minutes])].sort((a, b) => a - b).map((value) => ({ value, label: `${value} min` }))} value={minutes} onChange={setMinutes} />
            <T v="strong">How do you feel?</T>
            <Segmented label="Energy" options={ENERGY} value={energy} onChange={setEnergy} />
            {recovery && (
              <Card>
                <T v="strong">{recovery.easy ? 'Maybe an easier one today' : 'Your sleep and heart rate'}</T>
                {recovery.facts.map((f) => <T key={f} v="small">{f}</T>)}
                {recovery.easy && <T v="small">{picked === null ? 'So I’ve picked Tired, which means fewer sets and more rest. Change it if you feel fine.' : 'You’ve said how you feel, so I’ll go with that.'}</T>}
                <T v="small" tone="muted">From Apple Health. It stays on this device.</T>
              </Card>
            )}
            <HealthMore text={`Share sleep and resting heart rate, and ${TRAINER_NAME} can suggest an easier session when you need one.`} />
            <T v="strong">Where are you?</T>
            <Segmented label="Place" options={PLACES} value={profile.place} onChange={(place) => updateProfile({ place })} />
            {summary}
            {hasHistory && <T v="small" tone="muted">Last two weeks: {BODY_PARTS.map((p) => `${BODY_PART_LABEL[p].toLowerCase()} ${plural(Math.round(recent[p]), 'set')}`).join(', ')}.</T>}
            <Card style={{ paddingVertical: 6 }}>
              <LinkRow icon="exercises" title="Change your equipment" onPress={() => router.push('/equipment')} />
              <LinkRow icon="spark" title="Notes on your training" onPress={() => router.push('/coach')} />
            </Card>
          </>
        </Columns>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ line: { borderTopWidth: 1, paddingTop: 12, gap: 2 } });
