import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Choice, DayPicker, isPlannable, TimePicker, type Days } from '@/components/choices';
import { EquipmentPicker, EquipmentSummary } from '@/components/equipment-picker';
import { Icon } from '@/components/icon';
import { Swatches } from '@/components/swatches';
import { Button, Card, Columns, IconButton, Row, Screen, Segmented, T } from '@/components/ui';
import { EQUIPMENT_PICTURE } from '@/data/equipment-pictures';
import { kitLabel } from '@/data/equipment';
import { BODY_PART_LABEL, BODY_PARTS, EXERCISES, getExercise, type Exercise, type Place } from '@/data/exercises';
import { mediaFor } from '@/data/media';
import { FIGURE } from '@/data/media.generated';
import { dose, plural } from '@/lib/format';
import { aimOf, CHOICES, keepGoal } from '@/lib/ask';
import type { AimKind } from '@/lib/ask-types';
import { weekFor } from '@/lib/goal-match';
import { useBack, useLayout } from '@/lib/hooks';
import { LEVELS, UNITS, WEEKDAYS } from '@/lib/options';
import { bestAddition, fits, kitFor, PRESETS, sameKit, SPREAD, SUGGESTED } from '@/lib/setup';
import { dayNames } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { TRAINER_NAME } from '@/lib/trainer';
import { buildPlan, estimateMinutes, isGentle, startSets, targetReps } from '@/lib/training';
import type { Body, Experience, Goal, PlanItem, Profile, Unit } from '@/lib/types';

type Step = 'start' | 'body' | 'level' | 'kit' | 'goal' | 'time' | 'week' | 'pick';
/** The steps for each way to start. The first and last aren't questions, so they aren't counted. */
const PATHS: Record<'plan' | 'own', Step[]> = {
  plan: ['start', 'body', 'level', 'kit', 'goal', 'time', 'week'],
  own: ['start', 'body', 'kit', 'pick'],
};
/** Steps that use the whole window on an iPad. */
const WIDE: Step[] = ['kit', 'week', 'pick'];

/** The setup questions, ending in a suggested week, or in a first routine for people who make their own. */
export default function Onboarding() {
  const { completeOnboarding, createRoutine, setDraftTheme } = useStore.getState();
  const theme = useStore((s) => s.draftTheme);
  const [mode, setMode] = useState<'plan' | 'own'>('plan');
  const [step, setStep] = useState<Step>('start');
  const [body, setBody] = useState<Body | null>(null);
  const [experience, setExperience] = useState<Experience>('new');
  const [aim, setAim] = useState<AimKind | null>(null);
  // How many reps and how much rest, for workouts built later.
  const goal: Goal = aim === 'strength' ? 'strength' : aim === 'fitness' ? 'hiit' : 'muscle';
  const [place, setPlace] = useState<Place>('gym');
  const [kit, setKit] = useState<Pick<Profile, 'equipment' | 'dumbbells'>>({});
  const [unit, setUnit] = useState<Unit>('kg');
  // Null means they haven't chosen, so the suggestion for their level still applies.
  const [ownDays, setDays] = useState<number[] | null>(null);
  // Off means set days of the week. On means sessions in order, on whichever days suit.
  const [anyDay, setAnyDay] = useState(false);
  const [ownMinutes, setMinutes] = useState<number | null>(null);
  const [picked, setPicked] = useState<string[]>([]);

  const suggested = SUGGESTED[experience];
  const weekdays = ownDays ?? SPREAD[suggested.days];
  const minutes = ownMinutes ?? suggested.minutes;
  // The usual kit for a place is left out, so it can grow with the app.
  const setup = { place, dumbbells: kit.dumbbells, equipment: sameKit(kitFor({ place, equipment: kit.equipment }), kitFor({ place })) ? undefined : kit.equipment };
  // Back care and stretches wait for their own sections.
  const usable = EXERCISES.filter((e) => !isGentle(e) && fits(e, setup));
  const planned = { ...setup, goal, experience, minutes, daysPerWeek: (isPlannable(weekdays) ? weekdays.length : suggested.days) as Days };

  const path = PATHS[mode];
  const at = path.indexOf(step);
  const questions = path.length - 2;
  const go = (by: number) => setStep(path[at + by]);
  useBack(at > 0 ? () => go(-1) : null);
  const base = { body: body ?? 'male', theme, unit, ...setup };
  const finishPlan = () => {
    const { setTodayView, weekView } = useStore.getState();
    const profile = { ...base, goal, experience, minutes, weekdays, daysPerWeek: planned.daysPerWeek };
    completeOnboarding(profile, weekFor(aim!, { ...profile, updatedAt: 0 })?.days);
    keepGoal(aim!);
    if (anyDay) setTodayView(true, weekView);
  };
  const finishOwn = (ids: string[]) => {
    completeOnboarding({ ...base, goal, daysPerWeek: 3, own: true });
    if (ids.length) createRoutine({ title: 'My first routine', items: ids.map((id) => ({ exerciseId: id, sets: startSets(getExercise(id)!), reps: targetReps(getExercise(id)!, { goal }) })) });
  };

  const next: Record<Step, ReactNode> = {
    start: <Button label="Continue" onPress={() => go(1)} />,
    body: <Button label={body ? 'Continue' : 'Pick a body to continue'} disabled={!body} onPress={() => go(1)} />,
    level: <Button label="Continue" onPress={() => go(1)} />,
    kit: (
      <>
        <EquipmentSummary place={place} value={kit} />
        <Button label={mode === 'own' ? 'Show my exercises' : 'Continue'} onPress={() => { setPicked(picked.filter((id) => usable.some((e) => e.id === id))); go(1); }} />
      </>
    ),
    goal: <Button label={aim ? 'Continue' : 'Pick a goal to continue'} disabled={!aim} onPress={() => go(1)} />,
    time: <Button label={isPlannable(weekdays) ? (anyDay ? 'Suggest my sessions' : 'Suggest my week') : 'Pick at least 2 days'} disabled={!isPlannable(weekdays)} onPress={() => go(1)} />,
    week: (
      <>
        <Button label={anyDay ? 'Use these sessions' : 'Use this week'} onPress={finishPlan} />
        <Quiet label="Change my equipment" onPress={() => setStep('kit')} />
      </>
    ),
    pick: (
      <>
        <Button label={picked.length ? `Save my routine with ${plural(picked.length, 'exercise')}` : 'Tap the exercises you want'} disabled={!picked.length} onPress={() => finishOwn(picked)} />
        <Quiet label="I’ll do this later" onPress={() => finishOwn([])} />
      </>
    ),
  };

  return (
    // Each step is a new page, so it starts at the top.
    <Screen key={step} tab footer={<View style={[styles.narrow, { gap: 10 }]}>{next[step]}</View>}>
      {at > 0 && (
        <View style={[!WIDE.includes(step) && styles.narrow, { gap: 12 }]}>
          <Row style={{ justifyContent: 'flex-start' }}>
            <IconButton icon="back" label="Back" onPress={() => go(-1)} />
            <T v="small" tone="muted">{at <= questions ? `Step ${at} of ${questions}` : mode === 'own' ? 'Your exercises' : `From ${TRAINER_NAME}`}</T>
          </Row>
          {at <= questions && <Steps at={at} of={questions} />}
        </View>
      )}
      {step === 'start' && (
        <Question title="How do you want to start?" text="You can switch or do both at any time.">
          <View accessibilityRole="radiogroup" accessibilityLabel="How to start" style={{ gap: 12 }}>
            <Choice on={mode === 'plan'} onPress={() => setMode('plan')} title="Build my week for me" detail={`Five quick questions, then ${TRAINER_NAME} suggests a full week you can change.`} top={<WeekArt />} />
            <Choice on={mode === 'own'} onPress={() => setMode('own')} title="I’ll make my own" detail="Tell us your equipment, then pick from the exercises that fit it." top={<KitArt />} />
          </View>
        </Question>
      )}
      {step === 'body' && (
        <Question title="Which body should your demos show?" text="Every clip and muscle map will use it. You can change it later.">
          <Bodies value={body} onChange={setBody} />
          <T v="heading" header>Colour theme</T>
          <Swatches row value={theme} onChange={setDraftTheme} />
        </Question>
      )}
      {step === 'level' && (
        <Question title="How much have you trained?" text="This sets how many sets you do and which exercises come first.">
          <View accessibilityRole="radiogroup" accessibilityLabel="Experience" style={{ gap: 12 }}>
            {LEVELS.map((l, i) => <Choice key={l.value} on={experience === l.value} onPress={() => setExperience(l.value)} title={l.label} detail={l.detail} art={(on) => <Bars filled={i + 1} on={on} />} />)}
          </View>
        </Question>
      )}
      {step === 'kit' && (
        <>
          <View style={{ gap: 6 }}>
            <T v="title" header>What can you train with?</T>
            <T>Start from the closest match, then tap to add or remove.</T>
          </View>
          <Presets place={place} kit={kitFor({ place, equipment: kit.equipment })} onPick={(p) => { setPlace(p.place); setKit({ ...kit, equipment: { [p.place]: p.kit } }); }} />
          <EquipmentPicker key={`${place}/${unit}`} place={place} unit={unit} value={kit} onChange={setKit} />
          <T v="heading" header>Weights in</T>
          <Segmented label="Weight unit" options={UNITS} value={unit} onChange={setUnit} />
        </>
      )}
      {step === 'goal' && (
        <Question title="What’s your goal?" text="Your week is built around it. You can change it later.">
          <T v="small" tone="muted">Talk to a doctor before starting if you have an injury or health condition.</T>
          <View accessibilityRole="radiogroup" accessibilityLabel="Goal" style={{ gap: 12 }}>
            {CHOICES.filter((a) => a.kind !== 'own').map((a) => <Choice key={a.kind} on={aim === a.kind} onPress={() => setAim(a.kind)} title={a.title} detail={a.detail} art={(on) => <AimIcon kind={a.kind} on={on} />} />)}
          </View>
        </Question>
      )}
      {step === 'time' && (
        <Question title="When can you train?" text={isPlannable(weekdays) ? `${weekdays.length} ${anyDay ? 'sessions' : 'days'}, about ${span(weekdays.length * minutes)} a week.` : 'Pick at least 2 days.'}>
          <Segmented label="Days" options={DAYS} value={anyDay ? 'any' : 'set'} onChange={(v) => { setAnyDay(v === 'any'); if (!isPlannable(weekdays)) setDays(null); }} />
          {anyDay ? (
            <>
              <T v="heading" header>How many sessions a week?</T>
              <Segmented label="Sessions a week" options={COUNTS} value={weekdays.length as Days} onChange={(n) => setDays(SPREAD[n])} />
              <T>You do them in order, on whichever days suit you. Nothing counts as missed.</T>
            </>
          ) : <DayPicker value={weekdays} onChange={setDays} />}
          <T><T v="strong">{TRAINER_NAME} suggests {suggested.days} {anyDay ? 'sessions' : 'days'}.</T> {suggested.why}{weekdays.length === 5 && suggested.days < 5 && ' Five is the most we plan, so you can recover.'}</T>
          <T v="heading" header>How long each time?</T>
          <TimePicker value={minutes} onChange={setMinutes} />
        </Question>
      )}
      {step === 'week' && <Week aim={aim!} setup={planned} weekdays={weekdays} anyDay={anyDay} chosenDays={weekdays.length !== suggested.days} usable={usable.filter((e) => !e.manual)} look={{ body: base.body, theme }} />}
      {step === 'pick' && (
        <>
          <View style={{ gap: 6 }}>
            <T v="title" header>{plural(usable.length, 'exercise')} {usable.length === 1 ? 'fits' : 'fit'} your equipment</T>
            <T>Tap the ones you want in your first routine. You can change it any time.</T>
          </View>
          <PickExercises list={usable} picked={picked} onChange={setPicked} look={{ body: base.body, theme }} />
        </>
      )}
    </Screen>
  );
}

const DAYS = [{ value: 'set' as const, label: 'Set days' }, { value: 'any' as const, label: 'My days change' }];
const COUNTS = ([2, 3, 4, 5] as const).map((n) => ({ value: n as Days, label: String(n) }));

const span = (minutes: number) => (minutes < 60 ? `${minutes} minutes` : minutes === 60 ? '1 hour' : `${Math.round(minutes / 6) / 10} hours`);

function Question({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <View style={[styles.narrow, { gap: 16 }]}>
      <View style={{ gap: 6 }}>
        <T v="title" header>{title}</T>
        <T>{text}</T>
      </View>
      {children}
    </View>
  );
}

function Steps({ at, of }: { at: number; of: number }) {
  const t = useTheme();
  return (
    <View aria-hidden style={{ flexDirection: 'row', gap: 6 }}>
      {Array.from({ length: of }, (_, i) => <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i < at ? t.accent : t.raised }} />)}
    </View>
  );
}

function Quiet({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <T v="strong" tone="body">{label}</T>
    </Pressable>
  );
}

function WeekArt() {
  const t = useTheme();
  return (
    <View aria-hidden style={[styles.top, { backgroundColor: t.tint }]}>
      {[1, 0, 1, 0, 1, 1, 0].map((on, i) => (
        <View key={i} style={[styles.artDay, { backgroundColor: on ? t.accent : 'rgba(255,255,255,0.08)' }]}>{!!on && <Icon name="exercises" size={20} color={t.onAccent} />}</View>
      ))}
    </View>
  );
}

function KitArt() {
  const t = useTheme();
  return (
    <View aria-hidden style={[styles.top, { backgroundColor: t.tint }]}>
      {(['dumbbells', 'incline-bench', 'kettlebells'] as const).map((k) => <Image key={k} source={EQUIPMENT_PICTURE[k]} contentFit="contain" style={{ width: 88, height: 88 }} accessible={false} />)}
    </View>
  );
}

function Bars({ filled, on }: { filled: number; on: boolean }) {
  const t = useTheme();
  return (
    <View aria-hidden style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
      {[1, 2, 3].map((n) => <View key={n} style={{ width: 7, height: 7 + n * 6, borderRadius: 2, backgroundColor: on ? t.onAccent : t.text, opacity: n <= filled ? 1 : 0.3 }} />)}
    </View>
  );
}

function AimIcon({ kind, on }: { kind: AimKind; on: boolean }) {
  const t = useTheme();
  return <Icon name={aimOf(kind).icon} size={28} color={on ? t.onAccent : t.text} />;
}

function Bodies({ value, onChange }: { value: Body | null; onChange: (b: Body) => void }) {
  const t = useTheme();
  const { height } = useLayout();
  const theme = useStore((s) => s.draftTheme);
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Body" style={{ flexDirection: 'row', gap: 14 }}>
      {(['male', 'female'] as const).map((b) => (
        <Pressable key={b} accessibilityRole="radio" aria-checked={value === b} accessibilityState={{ checked: value === b }} onPress={() => onChange(b)} style={[styles.body, { borderColor: value === b ? t.accent : t.line }]}>
          <Image source={FIGURE[`${b}/${theme}`]} contentFit="contain" style={{ width: '100%', marginTop: 14, height: height < 720 ? 170 : 250 }} accessible={false} />
          <View style={[styles.bodyLabel, { backgroundColor: value === b ? t.accent : t.card }]}>
            <T v="strong" tone={value === b ? 'onAccent' : 'text'}>{b === 'male' ? 'Male' : 'Female'}</T>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

function Presets({ place, kit, onPick }: { place: Place; kit: Parameters<typeof sameKit>[0]; onPick: (p: (typeof PRESETS)[number]) => void }) {
  const t = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
      {PRESETS.map((p) => {
        const on = p.place === place && sameKit(p.kit, kit);
        return (
          <Pressable key={p.id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onPick(p)} style={[styles.preset, { backgroundColor: on ? t.accent : t.card, borderColor: on ? t.accent : t.line }]}>
            <T v="strong" tone={on ? 'onAccent' : 'text'} style={{ fontSize: 14 }}>{p.label}</T>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

type Look = Pick<Profile, 'body' | 'theme'>;

function Thumb({ exercise, look }: { exercise: Exercise; look: Look }) {
  return <Image source={mediaFor(exercise.id, look.body, look.theme).poster} contentFit="cover" style={styles.thumb} accessible={false} />;
}

const WHO: Record<Experience, string> = { new: 'a beginner', some: 'an intermediate lifter', experienced: 'an advanced lifter' };

type Suggested = { title: string; items: PlanItem[]; restSeconds?: number; day: number; was?: number };

/** The whole suggested week, with the reasons, before anything is saved. */
function Week({ aim, setup, weekdays, anyDay, chosenDays, usable, look }: { aim: AimKind; setup: Parameters<typeof buildPlan>[0] & { minutes: number; experience: Experience }; weekdays: number[]; anyDay: boolean; chosenDays: boolean; usable: Exercise[]; look: Look }) {
  const best = weekFor(aim, { ...setup, ...look, weekdays, unit: 'kg', updatedAt: 0 });
  // Equipment that no ready routine fits still gets a plan, by our usual rules.
  const sessions: Suggested[] = best ? best.days.map((d) => ({ ...d.copy, day: d.day, was: d.was })) : buildPlan(setup).sessions.map((x, i) => ({ ...x, day: weekdays[i] }));
  const outside = weekdays.filter((d) => best && !sessions.some((x) => x.day === d));
  const all = sessions.flatMap((s) => s.items);
  // Cardio and stretching weeks aren't meant to work every muscle.
  const missing = aim === 'fitness' || aim === 'mobility' ? [] : BODY_PARTS.filter((p) => !all.some((i) => getExercise(i.exerciseId)!.bodyPart === p));
  // More equipment only helps when nothing they have trains that muscle. Otherwise it is the time that ran out.
  const add = missing.some((p) => !usable.some((e) => e.bodyPart === p)) ? bestAddition(setup) : null;
  const longest = Math.max(...sessions.map((s) => estimateMinutes(s.items, s.restSeconds)));
  return (
    <>
      <T v="title" header>{anyDay ? 'Your suggested sessions' : 'Your suggested week'}</T>
      <Columns>
        <Card tinted>
          <T><T v="strong">{plural(setup.daysPerWeek, anyDay ? 'session' : 'day')}, because</T> {chosenDays ? 'you chose it' : `it suits ${WHO[setup.experience]}`}.</T>
          <T><T v="strong">To {aimOf(aim).title.toLowerCase()}:</T> {best ? `${anyDay ? best.title.replace(/\bday(s?)\b/g, 'session$1') : best.title}. ${best.why}` : 'the closest plan your equipment allows.'}</T>
          {outside.length > 0 && <T><T v="strong">{anyDay ? `${plural(outside.length, 'more time')} a week` : dayNames(outside)}:</T> a brisk walk, run or ride outside, because your equipment has no cardio.</T>}
          <T><T v="strong">{plural(usable.length, 'exercise')}</T> {usable.length === 1 ? 'fits' : 'fit'} the equipment you picked{longest < setup.minutes - 5 && `, which fills about ${longest} of your ${setup.minutes} minutes`}.</T>
          {missing.length > 0 && <T><T v="strong">Not covered:</T> {missing.map((p) => BODY_PART_LABEL[p].toLowerCase()).join(', ')}.{add && ` ${kitLabel(add.kit)} would help most.`}</T>}
        </Card>
        <>
          {sessions.map((s, i) => (
            <Card key={i}>
              <View>
                <T v="heading" header>{anyDay ? `Session ${i + 1}` : WEEKDAYS[s.day]}: {s.title}</T>
                <T v="small" tone="muted">{plural(s.items.length, 'exercise')}, about {estimateMinutes(s.items, s.restSeconds)} minutes{s.was && `. Shortened from ${s.was}`}</T>
              </View>
              {s.items.map((item) => {
                const e = getExercise(item.exerciseId)!;
                return (
                  <Row key={e.id}>
                    <Thumb exercise={e} look={look} />
                    <T style={{ flex: 1 }}>{e.name}</T>
                    <T v="small" tone="muted">{dose(e, item.sets, item.reps)}</T>
                  </Row>
                );
              })}
            </Card>
          ))}
        </>
      </Columns>
    </>
  );
}

function PickExercises({ list, picked, onChange, look }: { list: Exercise[]; picked: string[]; onChange: (ids: string[]) => void; look: Look }) {
  const t = useTheme();
  const { two } = useLayout();
  return (
    <View style={styles.list}>
      {list.map((e) => {
        const on = picked.includes(e.id);
        return (
          <View key={e.id} style={{ width: two ? '50%' : '100%', padding: 5 }}>
            <Pressable accessibilityRole="checkbox" accessibilityLabel={`${e.name}, ${BODY_PART_LABEL[e.bodyPart]}`} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => onChange(on ? picked.filter((id) => id !== e.id) : [...picked, e.id])} style={[styles.pick, { backgroundColor: t.card, borderColor: on ? t.accent : t.line }]}>
              <Thumb exercise={e} look={look} />
              <View style={{ flex: 1 }}>
                <T v="strong">{e.name}</T>
                <T v="small" tone="muted">{BODY_PART_LABEL[e.bodyPart]}</T>
              </View>
              <View style={[styles.tick, { backgroundColor: on ? t.accent : 'transparent', borderColor: on ? t.accent : t.muted }]}>{on && <Icon name="check" size={16} color={t.onAccent} />}</View>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  narrow: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  top: { height: 124, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  artDay: { width: 34, height: 50, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, borderWidth: 2, borderRadius: 24, overflow: 'hidden', backgroundColor: '#000' },
  bodyLabel: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  preset: { minHeight: 44, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, justifyContent: 'center' },
  thumb: { width: 72, height: 46, borderRadius: 10, backgroundColor: '#000' },
  list: { flexDirection: 'row', flexWrap: 'wrap', margin: -5 },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 2, borderRadius: 18, padding: 10 },
  tick: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
