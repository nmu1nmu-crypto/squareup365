import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { DashRing } from '@/components/charts';
import { HealthMore } from '@/components/health-more';
import { Icon } from '@/components/icon';
import { Swatches } from '@/components/swatches';
import { Card, Columns, LinkRow, Row, Screen, Segmented, Switchy, T } from '@/components/ui';
import { BODY_LAYERS } from '@/data/body.generated';
import { plural, shortDate } from '@/lib/format';
import { turnOnHealth } from '@/lib/account';
import { healthAvailable } from '@/lib/health';
import { useLayout } from '@/lib/hooks';
import { DAYS, EXPERIENCE, GOALS, PLACES, REST_OPTIONS, UNITS } from '@/lib/options';
import { awards, goalProgress } from '@/lib/progress';
import { DEFAULT_REST, experienceOf, goalsOf } from '@/lib/setup';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';
import { daysTrainedInYear, weekStreak } from '@/lib/training';
import type { Body } from '@/lib/types';
import { usesApple, useUser } from '@/lib/user';

const BODIES: { value: Body; label: string }[] = [{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }];

export default function ProfileTab() {
  const profile = useStore((s) => s.profile)!;
  const { updateProfile } = useStore.getState();
  const [open, setOpen] = useState<string | null>(null);
  const choice = <V extends string | number>(title: string, value: V, options: { value: V; label: string }[], onChange: (v: V) => void) => (
    <Choice title={title} value={value} options={options} onChange={onChange} open={open === title} onToggle={() => setOpen(open === title ? null : title)} />
  );

  return (
    <Screen tab>
      <T v="title" header>Profile</T>
      <Columns>
        <>
          <You />
          <Card>
            <T v="heading" header>Colour</T>
            <Swatches value={profile.theme} onChange={(theme) => updateProfile({ theme })} />
          </Card>
          <T v="heading" header>Body in demos</T>
          <View accessibilityRole="radiogroup" accessibilityLabel="Body in demos" style={{ flexDirection: 'row', gap: 12 }}>
            {BODIES.map((b) => <Figure key={b.value} {...b} on={profile.body === b.value} onPress={() => updateProfile({ body: b.value })} />)}
          </View>
        </>
        <>
          <T v="heading" header>Training</T>
          <Lines>
            {choice('Goal', profile.goal, GOALS.map((g) => ({ value: g.value, label: g.value[0].toUpperCase() + g.value.slice(1) })), (goal) => updateProfile({ goal }))}
            {choice('Days a week', profile.daysPerWeek, DAYS, (daysPerWeek) => updateProfile({ daysPerWeek }))}
            {choice('Where you train', profile.place, PLACES, (place) => updateProfile({ place }))}
            {choice('Lifting experience', experienceOf(profile), EXPERIENCE, (experience) => updateProfile({ experience }))}
            {choice('Rest between sets', profile.restSeconds ?? DEFAULT_REST, REST_OPTIONS, (restSeconds) => updateProfile({ restSeconds }))}
            {choice('Weights in', profile.unit, UNITS, (unit) => updateProfile({ unit }))}
            <LinkRow title="Your equipment" detail="What you have at each place" onPress={() => router.push('/equipment')} />
          </Lines>
          <Lines>
            <LinkRow icon="trophy" title="Goals and awards" onPress={() => router.push('/goals')} />
            <LinkRow icon="ruler" title="Body measures" detail="Weight, waist and body fat" onPress={() => router.push('/measures')} />
          </Lines>
          <HealthMore text="We can now save how hard a workout felt and show the distance of a run on your watch, as well as heart rate, calories, body measures and sleep." />
          <Lines>
            {healthAvailable() && <Health />}
            <Row style={styles.line}>
              <T v="strong" style={{ flex: 1 }}>Daily line on Today</T>
              <Switchy label="Daily line on Today" value={!profile.hideQuotes} onChange={(on) => updateProfile({ hideQuotes: !on })} />
            </Row>
            <LinkRow title="Account and data" onPress={() => router.push('/account')} />
            <LinkRow title="Privacy and terms" onPress={() => router.push('/legal')} />
          </Lines>
        </>
      </Columns>
    </Screen>
  );
}

/** Rows in one card with a thin line between them. */
function Lines({ children }: { children: ReactNode[] }) {
  const t = useTheme();
  return (
    <Card style={{ paddingVertical: 4, gap: 0 }}>
      {children.filter(Boolean).map((c, i) => <View key={i} style={i > 0 && { borderTopWidth: 1, borderColor: t.line }}>{c}</View>)}
    </Card>
  );
}

/** Shows the setting's value, and opens the options under it when tapped. */
function Choice<V extends string | number>({ title, value, options, onChange, open, onToggle }: { title: string; value: V; options: { value: V; label: string }[]; onChange: (v: V) => void; open: boolean; onToggle: () => void }) {
  const t = useTheme();
  const now = options.find((o) => o.value === value)?.label ?? `${value}`;
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${now}`} accessibilityState={{ expanded: open }} aria-expanded={open} onPress={onToggle} style={({ pressed }) => [styles.line, { opacity: pressed ? 0.7 : 1 }]}>
        <T v="strong" style={{ flex: 1 }}>{title}</T>
        <T v="small">{now}</T>
        <Icon name={open ? 'up' : 'down'} size={18} color={t.muted} />
      </Pressable>
      {open && <View style={{ paddingBottom: 12 }}><Segmented label={title} options={options} value={value} onChange={onChange} /></View>}
    </>
  );
}

function You() {
  const t = useTheme();
  const profile = useStore((s) => s.profile)!;
  const workouts = useStore((s) => s.workouts);
  const synced = useStore((s) => s.lastSyncedAt);
  const user = useUser();
  const backup = useStore((s) => s.backup);
  const { two, wide } = useLayout();
  const week = goalProgress(workouts, profile)[0];
  const days = daysTrainedInYear(workouts);
  const streak = weekStreak(workouts);
  const earned = awards(workouts, goalsOf(profile).week).filter((a) => a.earnedAt).length;
  const numbers = [[days, days === 1 ? 'day this year' : 'days this year'], [streak, 'week streak'], [earned, earned === 1 ? 'award' : 'awards']] as const;
  const when = new Date(synced).toDateString() === new Date().toDateString() ? 'today' : shortDate(synced);
  return (
    <Card>
      <Pressable accessibilityRole="button" onPress={() => router.push('/account')} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 16, opacity: pressed ? 0.7 : 1 })}>
        {/* No room for it in two narrow columns, as on an open foldable. */}
        {(!two || wide) && (
          <DashRing size={84} fraction={week.done / week.target} dashes={16} stroke={5} round color={t.accent} track={t.raised}>
            <Icon name="user" size={34} color={t.text} />
          </DashRing>
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <T v="heading">{user && backup ? 'You’re backed up' : 'On this device only'}</T>
          <T v="small">{user ? `${usesApple(user) ? 'Signed in with Apple' : 'Signed in'}${!backup ? '. Backup is off.' : synced ? `. Last backup ${when}.` : ''}` : supabase ? 'Sign in to back up your workouts.' : 'Everything is saved here.'}</T>
        </View>
        <Icon name="chevron" size={18} color={t.muted} />
      </Pressable>
      <View style={[styles.numbers, { borderColor: t.line }]}>
        {numbers.map(([n, label], i) => (
          <View key={i} accessible accessibilityLabel={i === 1 ? `${plural(n, 'week')} in a row` : `${n} ${label}`} style={{ flex: 1, alignItems: 'center' }}>
            <T v="number" style={{ fontWeight: '600', fontSize: 26, lineHeight: 31, color: t.data[[0, 1, 3][i]] }}>{n}</T>
            <T v="small" style={{ fontSize: 12, lineHeight: 16, textAlign: 'center' }}>{label}</T>
          </View>
        ))}
      </View>
    </Card>
  );
}

function Figure({ value, label, on, onPress }: { value: Body; label: string; on: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: on }} aria-checked={on} onPress={onPress} style={[styles.figure, { borderColor: on ? t.accent : t.line }]}>
      {/* The front view is the left half of the picture. */}
      <View style={styles.front}>
        <Image source={BODY_LAYERS[value].base} contentFit="fill" style={styles.photo} accessible={false} />
      </View>
      <View style={[styles.name, { backgroundColor: on ? t.accent : t.card }]}>
        <T v="strong" tone={on ? 'onAccent' : 'text'} style={{ fontSize: 14 }}>{label}</T>
      </View>
    </Pressable>
  );
}

function Health() {
  const on = useStore((s) => s.health);
  const { setHealth } = useStore.getState();
  const [failed, setFailed] = useState(false);

  const turn = async (next: boolean) => {
    setFailed(false);
    if (!next) return setHealth(false);
    if (!(await turnOnHealth())) setFailed(true);
  };
  return (
    <Row style={[styles.line, { paddingVertical: 8 }]}>
      <View style={{ flex: 1 }}>
        <T v="strong">Apple Health</T>
        <T v="small" tone={failed ? 'soft' : 'muted'}>
          {failed ? 'Apple Health isn’t connected. Switch it on to try again.' : on ? 'To change what’s shared, open the Health app, tap your picture, then Apps. What we read from Health stays on this device.' : 'Saves workouts and body measures, and brings in measures, heart rate, calories, distance and sleep.'}
        </T>
      </View>
      <Switchy label="Apple Health" value={on} onChange={(v) => void turn(v)} />
    </Row>
  );
}

const styles = StyleSheet.create({
  line: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 8 },
  numbers: { flexDirection: 'row', borderTopWidth: 1, paddingTop: 14, marginTop: 4 },
  figure: { flex: 1, height: 152, borderRadius: 20, borderWidth: 2, overflow: 'hidden', backgroundColor: '#000' },
  front: { alignSelf: 'center', marginTop: 8, width: 112, height: 144, overflow: 'hidden' },
  photo: { width: 225, height: 240 },
  name: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 36, alignItems: 'center', justifyContent: 'center' },
});
