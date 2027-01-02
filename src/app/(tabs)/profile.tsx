import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { Children, useCallback, useState, type PropsWithChildren, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { DeleteAccount } from '@/components/delete-account';
import { LeaveOut } from '@/components/leave-out';
import { HealthMore } from '@/components/health-more';
import { Icon } from '@/components/icon';
import { Swatches } from '@/components/swatches';
import { WATCH_LOOKS, WatchLooks } from '@/components/watch-looks';
import { Button, Card, Columns, Confirm, LinkRow, Row, Screen, Segmented, Switchy, T, TextStep } from '@/components/ui';
import { BODY_LAYERS } from '@/data/body.generated';
import { EXERCISES } from '@/data/exercises';
import { everythingJson, workoutsCsv } from '@/lib/export';
import { loadOwner, loadSent, useFeedback } from '@/lib/feedback';
import { signOut, turnOnHealth } from '@/lib/account';
import { healthAvailable } from '@/lib/health';
import { EXPERIENCE, GOALS, PLACES, REST_OPTIONS, UNITS } from '@/lib/options';
import { startTour } from '@/lib/practice';
import { changeRestAlerts, useRestAlertsOn } from '@/lib/rest-alert';
import { VOICES, voiceOf, type RestVoice } from '@/lib/rest-lines';
import { hush, say } from '@/lib/rest-voice';
import { DEFAULT_REST, experienceOf } from '@/lib/setup';
import { shareFile } from '@/lib/share-file';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { emailSupport, SUPPORT_EMAIL } from '@/lib/support';
import { THEMES, useTheme } from '@/lib/theme';
import { TRAINER_NAME } from '@/lib/trainer';
import { finished, listed } from '@/lib/training';
import type { Body } from '@/lib/types';
import { TOUR_TITLE, WATCH_TOUR_TITLE } from '@/lib/tour';
import { usesApple, useUser } from '@/lib/user';
import { useWatch } from '@/lib/watch';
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
  const aims = useStore((s) => s.aims.length);
  const alerts = useRestAlertsOn();
  const watch = useWatch((s) => s.paired);
  const [noMail, setNoMail] = useState(false);
  const opener = (title: string) => ({ open: open === title, onToggle: () => setOpen(open === title ? null : title) });
  const choice = <V extends string | number>(title: string, value: V, options: { value: V; label: string }[], onChange: (v: V) => void) => (
    <Choice title={title} value={value} options={options} onChange={onChange} {...opener(title)} />
  );

  const theme = THEMES[profile.theme];

  return (
    <TextStep value={1}>
      <Screen tab header={<T v="title" header>Profile</T>}>
        <Columns>
          <>
            <Tours />
            {supabase && (
              <Group title="Account">
                <Account />
              </Group>
            )}
            <Group title="Preferences">
              <Lines>
                {choice('Units', profile.unit, UNITS, (unit) => updateProfile({ unit }))}
                {choice('Rest between sets', profile.restSeconds ?? DEFAULT_REST, REST_OPTIONS, (restSeconds) => updateProfile({ restSeconds }))}
                <Opens title="Voice during rest" now={voiceOf(profile)?.name ?? 'Off'} {...opener('Voice during rest')}>
                  <RestVoices />
                </Opens>
                <Opens title="App colour" now={theme.label} dot={theme.accent} {...opener('App colour')}>
                  <Swatches value={profile.theme} onChange={(name) => updateProfile({ theme: name })} />
                </Opens>
                <Opens title="Body in demos" now={BODIES.find((b) => b.value === profile.body)!.label} {...opener('Body in demos')}>
                  <View accessibilityRole="radiogroup" accessibilityLabel="Body in demos" style={{ flexDirection: 'row', gap: 12 }}>
                    {BODIES.map((b) => <Figure key={b.value} {...b} on={profile.body === b.value} onPress={() => updateProfile({ body: b.value })} />)}
                  </View>
                </Opens>
                {watch && (
                  <Opens title="Watch workout screen" now={WATCH_LOOKS.find((l) => l.value === (profile.watchLook ?? 'numbers'))!.label} {...opener('Watch workout screen')}>
                    <WatchLooks />
                  </Opens>
                )}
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
            <Group title={TRAINER_NAME} note={`${TRAINER_NAME} uses these to suggest exercises and weights, and to plan ${profile.bySession ? 'new sessions' : 'a new week'}.`}>
              <Lines>
                {choice('Training style', profile.goal, GOALS, (goal) => updateProfile({ goal }))}
                {choice('Lifting experience', experienceOf(profile), EXPERIENCE, (experience) => updateProfile({ experience }))}
                {choice('Where you train', profile.place, PLACES, (place) => updateProfile({ place }))}
                <LinkRow title="Your equipment" onPress={() => router.push('/equipment')} />
                <Opens title="Movements to leave out" now={profile.leaveOut?.length ? `${profile.leaveOut.length}` : 'None'} {...opener('Movements to leave out')}>
                  <LeaveOut />
                </Opens>
                <LinkRow title="My goal" value={aims ? `${aims}` : undefined} onPress={() => router.push('/ask-ai')} />
                <LinkRow title="Build a workout" onPress={() => router.push('/trainer')} />
                <LinkRow title={`Ask ${TRAINER_NAME}`} onPress={() => router.push('/coach')} />
              </Lines>
            </Group>
            <Group title="Routines">
              <Lines>
                <LinkRow title="My routines" value={`${routines}`} onPress={() => router.navigate('/routines')} />
                <LinkRow title={profile.bySession ? 'Plan new sessions' : 'Plan a new week'} onPress={() => router.push('/plan')} />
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
            <Replay />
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
    </TextStep>
  );
}

/** The guided tours. With an Apple Watch paired, its guide shares the space of the phone's, so the page doesn't grow. */
function Tours() {
  const t = useTheme();
  // The practice needs the workout page to itself.
  const busy = useStore((s) => s.active !== null);
  const watch = useWatch((s) => s.paired);
  return (
    <Group title="Guided tours">
      <View style={styles.tours}>
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy} onPress={startTour} style={({ pressed }) => [styles.tour, { backgroundColor: t.tint, borderColor: t.outline, opacity: busy ? 0.6 : pressed ? 0.7 : 1 }]}>
          <Icon name="play" size={26} color={t.accent} />
          <T v="strong">Try a practice workout</T>
          {busy && <T v="small">Finish your workout first</T>}
        </Pressable>
        {watch ? (
          <View style={styles.guides}>
            {([['phone', 'iPhone', TOUR_TITLE, '/tour'], ['watch', 'Apple Watch', WATCH_TOUR_TITLE, '/tour?on=watch']] as const).map(([icon, label, spoken, href]) => (
              <Pressable key={icon} accessibilityRole="button" accessibilityLabel={spoken} onPress={() => router.push(href)} style={({ pressed }) => [styles.guide, { backgroundColor: t.tint, borderColor: t.outline, opacity: pressed ? 0.7 : 1 }]}>
                <Icon name={icon} size={22} color={t.accent} />
                <View style={{ flex: 1 }}><T v="strong">{label}</T></View>
              </Pressable>
            ))}
          </View>
        ) : (
          <Pressable accessibilityRole="button" onPress={() => router.push('/tour')} style={({ pressed }) => [styles.tour, { backgroundColor: t.tint, borderColor: t.outline, opacity: pressed ? 0.7 : 1 }]}>
            <Icon name="phone" size={26} color={t.accent} />
            <T v="strong">{TOUR_TITLE}</T>
          </Pressable>
        )}
      </View>
    </Group>
  );
}

/** A heading, the rows that belong to it, and an optional line of help underneath. */
function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <T v="heading" header>{title}</T>
      {children}
      {note && <T v="small" tone="muted">{note}</T>}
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
  const replaying = useStore((s) => s.replaying);
  const signedIn = useStore((s) => s.signedIn);
  // Without signal the rows stay as they were.
  useFocusEffect(useCallback(() => {
    if (!signedIn) return;
    void loadSent().catch(() => undefined);
    void loadOwner().catch(() => undefined);
  }, [signedIn]));
  return (
    <Group title="Feedback">
      <Lines>
        <LinkRow title="Send feedback" detail="Ask for an exercise or equipment, or tell us about the app" onPress={() => router.push('/feedback')} />
        <LinkRow title="What you’ve sent" value={sent ? `${sent}` : undefined} onPress={() => router.push('/feedback/sent')} />
        {owner && !replaying && <LinkRow title="Everyone’s feedback" onPress={() => router.push('/feedback/all')} />}
      </Lines>
    </Group>
  );
}

/** Only for the app's owner, to check the first-time screens without erasing anything. */
function Replay() {
  const owner = useFeedback((s) => s.owner);
  const next = useStore((s) => s.replayNext);
  const replaying = useStore((s) => s.replaying);
  // Once it's on, it can be turned off with no signal too.
  if (replaying || !(owner || next)) return null;
  return (
    <Group title="Testing" note="Only you see this. Close the app fully, then open it to go through the welcome, sign-in, setup and tips as a new person. Your own data is put aside, and comes back when you tap End preview or open the app again.">
      <Lines>
        <Row style={styles.line}>
          <T v="strong" style={{ flex: 1 }}>Show first-time screens next time</T>
          <Switchy label="Show first-time screens next time" value={next} onChange={(replayNext) => useStore.setState({ replayNext })} />
        </Row>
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

/** Picking a voice plays it. */
function RestVoices() {
  const t = useTheme();
  const voice = useStore((s) => voiceOf(s.profile)?.id ?? null);
  const watch = useWatch((s) => s.paired);
  const pick = (id: RestVoice | null) => {
    useStore.getState().updateProfile(id ? { restVoice: id, muteRest: false } : { muteRest: true });
    if (id) say(id, 'ten');
    else hush();
  };
  const row = (id: RestVoice | null, name: string, about: string) => {
    const on = voice === id;
    return (
      <Pressable key={name} accessibilityRole="radio" accessibilityLabel={`${name}, ${about}`} accessibilityState={{ checked: on }} aria-checked={on} onPress={() => pick(id)} style={({ pressed }) => [styles.voice, { backgroundColor: on ? t.tint : undefined, opacity: pressed ? 0.7 : 1 }]}>
        <Icon name={id ? 'sound' : 'mute'} size={20} color={on ? t.ink : t.muted} />
        <View style={{ flex: 1 }}>
          <T v="strong">{name}</T>
          <T v="small" tone="muted">{about}</T>
        </View>
        {on && <Icon name="check" size={20} color={t.ink} />}
      </Pressable>
    );
  };
  return (
    <View style={{ gap: 4 }}>
      <T v="small">Speaks with 10 seconds left and again with 1 second left. Tap a voice to hear it.{watch && ' Your Apple Watch uses it too.'}</T>
      <View accessibilityRole="radiogroup" accessibilityLabel="Voice during rest">
        {VOICES.map((v) => row(v.id, v.name, v.about))}
        {row(null, 'Off', 'No voice')}
      </View>
    </View>
  );
}

function ExportData() {
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const save = async (kind: 'csv' | 'json') => {
    setStatus(null);
    setSaving(true);
    const s = useStore.getState();
    const name = `squareUpGym-${kind === 'csv' ? 'workouts' : 'everything'}-${dateKey(Date.now())}.${kind}`;
    try {
      if (kind === 'csv') await shareFile(name, workoutsCsv(s.workouts, s.profile!.unit), 'text/csv');
      else await shareFile(name, everythingJson(s), 'application/json');
    } catch {
      setStatus('Couldn’t make the file. Try again.');
    } finally {
      setSaving(false);
    }
  };
  const any = useStore((s) => finished(s.workouts).length > 0);
  return (
    <View style={{ gap: 10 }}>
      <T v="small">The spreadsheet has every set you’ve logged. The full copy also has your routines, own exercises, measures and settings. Readings from Apple Health are left out.</T>
      <Button kind="quiet" icon="share" label="Workouts as a spreadsheet" disabled={!any || saving} onPress={() => void save('csv')} />
      <Button kind="quiet" icon="share" label="Full copy" disabled={saving} onPress={() => void save('json')} />
      {status && <T v="small" tone="soft">{status}</T>}
    </View>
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
      {status && <T v="small" tone="soft">{status}</T>}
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
        <T v="strong" tone={on ? 'onAccent' : 'text'} style={{ fontSize: 15 }}>{label}</T>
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

/** Two of these are equally wide, with or without padding of their own. */
const HALF = { flexGrow: 1, flexShrink: 1, flexBasis: '48%' } as const;

const styles = StyleSheet.create({
  group: { gap: 10, marginBottom: 12 },
  tours: { flexDirection: 'row', gap: 12 },
  guides: { ...HALF, gap: 12 },
  guide: { flexGrow: 1, minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 20, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 3 },
  tour: { ...HALF, borderRadius: 24, borderWidth: 1, padding: 16, gap: 8 },
  dot: { width: 14, height: 14, borderRadius: 7 },
  voice: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6 },
  line: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 8 },
  figure: { flex: 1, height: 152, borderRadius: 20, borderWidth: 2, overflow: 'hidden', backgroundColor: '#000' },
  front: { alignSelf: 'center', marginTop: 8, width: 112, height: 144, overflow: 'hidden' },
  photo: { width: 225, height: 240 },
  name: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 36, alignItems: 'center', justifyContent: 'center' },
});
