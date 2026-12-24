import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { Children, useCallback, useState, type PropsWithChildren, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { DashRing } from '@/components/charts';
import { DeleteAccount } from '@/components/delete-account';
import { HealthMore } from '@/components/health-more';
import { Icon } from '@/components/icon';
import { Swatches } from '@/components/swatches';
import { Button, Card, Columns, Confirm, LinkRow, Row, Screen, Segmented, Switchy, T } from '@/components/ui';
import { BODY_LAYERS } from '@/data/body.generated';
import { EXERCISES } from '@/data/exercises';
import { everythingJson, workoutsCsv } from '@/lib/export';
import { loadOwner, loadSent, useFeedback } from '@/lib/feedback';
import { plural, shortDate } from '@/lib/format';
import { signOut, turnOnHealth } from '@/lib/account';
import { healthAvailable } from '@/lib/health';
import { useLayout } from '@/lib/hooks';
import { EXPERIENCE, GOALS, PLACES, REST_OPTIONS, UNITS } from '@/lib/options';
import { goalProgress } from '@/lib/progress';
import { changeRestAlerts, useRestAlertsOn } from '@/lib/rest-alert';
import { DEFAULT_REST, experienceOf } from '@/lib/setup';
import { shareFile } from '@/lib/share-file';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { emailSupport, SUPPORT_EMAIL } from '@/lib/support';
import { THEMES, useTheme } from '@/lib/theme';
import { TRAINER_NAME } from '@/lib/trainer';
import { daysTrainedInYear, finished, listed, weekStreak } from '@/lib/training';
import type { Body } from '@/lib/types';
import { usesApple, useUser } from '@/lib/user';
import { dateKey } from '@/lib/week';

const BODIES: { value: Body; label: string }[] = [{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }];

export default function ProfileTab() {
  const profile = useStore((s) => s.profile)!;
  const { updateProfile } = useStore.getState();
  const [open, setOpen] = useState<string | null>(null);
  const user = useUser();
  const backup = useStore((s) => s.backup);
  const routines = useStore((s) => s.routines.filter(listed).length);
  const own = useStore((s) => s.customExercises.filter((c) => !c.deletedAt).length);
  const alerts = useRestAlertsOn();
  const [noMail, setNoMail] = useState(false);
  const opener = (title: string) => ({ open: open === title, onToggle: () => setOpen(open === title ? null : title) });
  const choice = <V extends string | number>(title: string, value: V, options: { value: V; label: string }[], onChange: (v: V) => void) => (
    <Choice title={title} value={value} options={options} onChange={onChange} {...opener(title)} />
  );

  const theme = THEMES[profile.theme];

  return (
    <Screen tab>
      <T v="title" header>Profile</T>
      <Columns>
        <>
          <Group title="Account">
            <You />
            {supabase && <Account />}
          </Group>
          <Group title="Preferences">
            <Lines>
              {choice('Units', profile.unit, UNITS, (unit) => updateProfile({ unit }))}
              {choice('Rest between sets', profile.restSeconds ?? DEFAULT_REST, REST_OPTIONS, (restSeconds) => updateProfile({ restSeconds }))}
              <Opens title="App colour" now={theme.label} dot={theme.accent} {...opener('App colour')}>
                <Swatches value={profile.theme} onChange={(name) => updateProfile({ theme: name })} />
              </Opens>
              <Opens title="Body in demos" now={BODIES.find((b) => b.value === profile.body)!.label} {...opener('Body in demos')}>
                <View accessibilityRole="radiogroup" accessibilityLabel="Body in demos" style={{ flexDirection: 'row', gap: 12 }}>
                  {BODIES.map((b) => <Figure key={b.value} {...b} on={profile.body === b.value} onPress={() => updateProfile({ body: b.value })} />)}
                </View>
              </Opens>
              <Row style={styles.line}>
                <T v="strong" style={{ flex: 1 }}>Daily line on Today</T>
                <Switchy label="Daily line on Today" value={!profile.hideQuotes} onChange={(on) => updateProfile({ hideQuotes: !on })} />
              </Row>
            </Lines>
          </Group>
          <Group title="Exercises">
            <Lines>
              <LinkRow title="All exercises" value={`${EXERCISES.length + own}`} onPress={() => router.navigate('/exercises')} />
              <LinkRow title="Make your own exercise" onPress={() => router.push('/custom-exercise')} />
            </Lines>
          </Group>
        </>
        <>
          <Group title={TRAINER_NAME} note={`${TRAINER_NAME} uses these to suggest exercises and weights, and to plan a new week.`}>
            <Lines>
              {choice('Goal', profile.goal, GOALS.map((g) => ({ value: g.value, label: g.value[0].toUpperCase() + g.value.slice(1) })), (goal) => updateProfile({ goal }))}
              {choice('Lifting experience', experienceOf(profile), EXPERIENCE, (experience) => updateProfile({ experience }))}
              {choice('Where you train', profile.place, PLACES, (place) => updateProfile({ place }))}
              <LinkRow title="Your equipment" onPress={() => router.push('/equipment')} />
              <LinkRow title={`Ask ${TRAINER_NAME}`} onPress={() => router.push('/trainer')} />
            </Lines>
          </Group>
          <Group title="Routines">
            <Lines>
              <LinkRow title="My routines" value={`${routines}`} onPress={() => router.navigate('/routines')} />
              <LinkRow title="Plan a new week" onPress={() => router.push('/plan')} />
              <LinkRow title="Add a shared routine" onPress={() => router.push('/shared')} />
            </Lines>
          </Group>
          {alerts !== null && (
            <Group title="Notifications" note="Tells you when rest is over, even with your phone locked.">
              <Lines>
                <LinkRow title="Rest timer alerts" value={alerts ? 'On' : 'Off'} onPress={() => void changeRestAlerts()} />
              </Lines>
            </Group>
          )}
          <Group title="Manage data">
            <Lines>
              {supabase && <LinkRow title="Backup" value={user && backup ? 'On' : 'Off'} onPress={() => router.push('/account')} />}
              <Opens title="Export data" {...opener('Export data')}>
                <ExportData />
              </Opens>
              <LinkRow title="Erase data on this device" onPress={() => router.push('/account')} />
            </Lines>
          </Group>
          {healthAvailable() && (
            <Group title="Connected">
              <HealthMore text="We can now save how hard a workout felt and show the distance of a run on your watch, as well as heart rate, calories, body measures and sleep." />
              <Lines>
                <Health />
              </Lines>
            </Group>
          )}
          {supabase && <Feedback />}
          <Group title="About">
            <Lines>
              <LinkRow title="Contact support" detail={noMail ? `No email app is set up. Write to ${SUPPORT_EMAIL}.` : SUPPORT_EMAIL} onPress={() => void emailSupport().then((opened) => setNoMail(!opened))} />
              <LinkRow title="Privacy and terms" onPress={() => router.push('/legal')} />
              <Row style={styles.line}>
                <T v="strong">Version</T>
                <T v="small" tone="muted">{Constants.expoConfig?.version}</T>
              </Row>
            </Lines>
          </Group>
        </>
      </Columns>
    </Screen>
  );
}

/** A heading, the rows that belong to it, and an optional line of help underneath. */
function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <T v="heading" header style={styles.inset}>{title}</T>
      {children}
      {note && <T v="small" tone="muted" style={styles.inset}>{note}</T>}
    </View>
  );
}

/** Rows in one card with a thin line between them. */
function Lines({ children }: { children: ReactNode }) {
  const t = useTheme();
  return (
    <Card style={{ paddingVertical: 4, gap: 0 }}>
      {Children.toArray(children).map((c, i) => <View key={i} style={i > 0 && { borderTopWidth: 1, borderColor: t.line }}>{c}</View>)}
    </Card>
  );
}

function Feedback() {
  const sent = useFeedback((s) => s.sent?.length);
  const owner = useFeedback((s) => s.owner);
  // Without signal the rows stay as they were.
  useFocusEffect(useCallback(() => {
    void loadSent().catch(() => undefined);
    void loadOwner().catch(() => undefined);
  }, []));
  return (
    <Group title="Feedback">
      <Lines>
        <LinkRow icon="chat" title="Send feedback" detail="Ask for an exercise or equipment, or tell us about the app" onPress={() => router.push('/feedback')} />
        <LinkRow icon="list" title="What you’ve sent" value={sent ? `${sent}` : undefined} onPress={() => router.push('/feedback/sent')} />
        {owner && <LinkRow icon="user" title="Everyone’s feedback" onPress={() => router.push('/feedback/all')} />}
      </Lines>
    </Group>
  );
}

type Opener = { open: boolean; onToggle: () => void };

/** Shows the setting's value, and opens what changes it underneath when tapped. */
function Opens({ title, now, dot, open, onToggle, children }: PropsWithChildren<Opener & { title: string; now?: string; dot?: string }>) {
  const t = useTheme();
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={now ? `${title}, ${now}` : title} accessibilityState={{ expanded: open }} aria-expanded={open} onPress={onToggle} style={({ pressed }) => [styles.line, { opacity: pressed ? 0.7 : 1 }]}>
        <T v="strong" style={{ flex: 1 }}>{title}</T>
        {dot && <View style={[styles.dot, { backgroundColor: dot }]} />}
        {now && <T v="small" tone="muted">{now}</T>}
        <Icon name={open ? 'up' : 'down'} size={18} color={t.muted} />
      </Pressable>
      {open && <View style={{ paddingBottom: 14 }}>{children}</View>}
    </>
  );
}

function Choice<V extends string | number>({ title, value, options, onChange, ...opener }: Opener & { title: string; value: V; options: { value: V; label: string }[]; onChange: (v: V) => void }) {
  return (
    <Opens title={title} now={options.find((o) => o.value === value)?.label ?? `${value}`} {...opener}>
      <Segmented label={title} options={options} value={value} onChange={onChange} />
    </Opens>
  );
}

function ExportData() {
  const [status, setStatus] = useState<string | null>(null);
  const save = async (kind: 'csv' | 'json') => {
    setStatus(null);
    const s = useStore.getState();
    const name = `SquareUpGym-${kind === 'csv' ? 'workouts' : 'everything'}-${dateKey(Date.now())}.${kind}`;
    try {
      if (kind === 'csv') await shareFile(name, workoutsCsv(s.workouts, s.profile!.unit), 'text/csv');
      else await shareFile(name, everythingJson(s), 'application/json');
    } catch {
      setStatus('Couldn’t make the file. Try again.');
    }
  };
  const any = useStore((s) => finished(s.workouts).length > 0);
  return (
    <View style={{ gap: 10 }}>
      <T v="small">The spreadsheet has every set you’ve logged. The full copy also has your routines, own exercises, measures and settings. Readings from Apple Health are left out.</T>
      <Button kind="quiet" icon="share" label="Workouts as a spreadsheet" disabled={!any} onPress={() => void save('csv')} />
      <Button kind="quiet" icon="share" label="Full copy" onPress={() => void save('json')} />
      {status && <T v="small" tone="soft">{status}</T>}
    </View>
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
  const numbers = [[days, days === 1 ? 'day this year' : 'days this year'], [streak, 'week streak']] as const;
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
          <T v="small">{user ? (!backup ? 'You’re signed in, but backup is off.' : synced ? `Last backup ${when}.` : 'Backup is on.') : supabase ? 'Sign in to back up your workouts.' : 'Everything is saved here.'}</T>
        </View>
        <Icon name="chevron" size={18} color={t.muted} />
      </Pressable>
      <View style={[styles.numbers, { borderColor: t.line }]}>
        {numbers.map(([n, label], i) => (
          <View key={i} accessible accessibilityLabel={i === 1 ? `${plural(n, 'week')} in a row` : `${n} ${label}`} style={{ flex: 1, alignItems: 'center' }}>
            <T v="number" style={{ fontWeight: '600', fontSize: 26, lineHeight: 31, color: t.data[i] }}>{n}</T>
            <T v="small" style={{ fontSize: 12, lineHeight: 16, textAlign: 'center' }}>{label}</T>
          </View>
        ))}
      </View>
    </Card>
  );
}

/** Who is signed in, and the ways out. */
function Account() {
  const user = useUser();
  // With no signal the session can be missing while the person is still signed in on this device.
  const signedIn = useStore((s) => s.signedIn) || !!user;
  const [asking, setAsking] = useState<'out' | 'delete' | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const run = (job: () => Promise<void>) => {
    setStatus(null);
    void job().catch((e: unknown) => setStatus(e instanceof Error ? e.message : 'Something went wrong. Try again.'));
  };

  if (!signedIn)
    return (
      <Lines>
        <LinkRow title="Sign in" onPress={() => router.push('/account')} />
      </Lines>
    );
  return (
    <>
      <Lines>
        {user && (
          <View style={[styles.line, { flexWrap: 'wrap', alignContent: 'center', columnGap: 8, rowGap: 0, paddingVertical: 8 }]}>
            <T v="strong" style={{ flexGrow: 1 }}>{usesApple(user) ? 'Signed in with Apple' : 'Signed in with email'}</T>
            {user.email && <T v="small" tone="muted" style={{ flexShrink: 1 }}>{user.email}</T>}
          </View>
        )}
        <Action title="Log out" onPress={() => setAsking('out')} />
        {user && <Action title="Delete account" danger onPress={() => setAsking('delete')} />}
      </Lines>
      {status && <T v="small" tone="soft" style={styles.inset}>{status}</T>}
      <Confirm
        open={asking === 'out'}
        onClose={() => setAsking(null)}
        onConfirm={() => run(signOut)}
        title="Log out?"
        message="Your workouts stay on this device. Sign in again with the same account to see them."
        action="Log out"
      />
      <DeleteAccount open={asking === 'delete'} onClose={() => setAsking(null)} run={run} />
    </>
  );
}

/** A row that does something here, so it has no arrow. */
function Action({ title, danger, onPress }: { title: string; danger?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.line, { opacity: pressed ? 0.7 : 1 }]}>
      <T v="strong" tone={danger ? 'danger' : 'text'}>{title}</T>
    </Pressable>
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
  group: { gap: 10, marginBottom: 12 },
  inset: { paddingHorizontal: 6 },
  dot: { width: 14, height: 14, borderRadius: 7 },
  line: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 8 },
  numbers: { flexDirection: 'row', borderTopWidth: 1, paddingTop: 14, marginTop: 4 },
  figure: { flex: 1, height: 152, borderRadius: 20, borderWidth: 2, overflow: 'hidden', backgroundColor: '#000' },
  front: { alignSelf: 'center', marginTop: 8, width: 112, height: 144, overflow: 'hidden' },
  photo: { width: 225, height: 240 },
  name: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 36, alignItems: 'center', justifyContent: 'center' },
});
