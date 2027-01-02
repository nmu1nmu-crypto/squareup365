import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '@/components/icon';
import { GoalFinds } from '@/components/goal-finds';
import { LeaveOut } from '@/components/leave-out';
import { Button, Card, Columns, Field, LinkRow, Picks, Row, Screen, Segmented, Switchy, T } from '@/components/ui';
import { type AIMS, aimOf, aimTitle, askAbout, askContext, choiceOf, CHOICES, isDue, keepGoal, problemWith, readCount, showCount, typedCount, type Asking } from '@/lib/ask';
import type { AimKind } from '@/lib/ask-types';
import { remindAt } from '@/lib/check-in-alert';
import { coachAvailable } from '@/lib/coach';
import { plural, shortDate, toUnit } from '@/lib/format';
import { logMeasure } from '@/lib/health-sync';
import { useNow } from '@/lib/hooks';
import { nameOf } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { listed } from '@/lib/training';
import { myNames } from '@/lib/user';
import { weekRoutines } from '@/lib/week';

/** Pick a goal, then find a routine for it on the phone, or have the AI check the ones you have. Nothing changes until you say so. */
export default function AskAi() {
  const now = useNow(60_000);
  const profile = useStore((s) => s.profile)!;
  const routines = useStore((s) => s.routines).filter((r) => listed(r) && r.items.length > 0);
  const aims = useStore((s) => s.aims);
  const measures = useStore((s) => s.measures);
  const agreed = useStore((s) => s.askConsent);
  const signedIn = useStore((s) => s.signedIn);
  // Set when a saved goal opens this to have routines checked.
  const { goal: from } = useLocalSearchParams<{ goal?: string }>();
  const saved = aims.find((a) => a.id === from);
  const shown = (m: ReturnType<typeof aimOf>['measure'], v: number | undefined) => (v === undefined ? '' : String(Math.round((m === 'kg' ? toUnit(v, profile.unit) : v) * 10) / 10));
  const [kind, setKind] = useState<AimKind | null>(saved?.kind ?? null);
  const [text, setText] = useState(saved?.words ?? '');
  const [counts, setCounts] = useState(() => {
    const m = saved && aimOf(saved.kind).measure;
    return { start: saved && m ? shown(m, saved.checks.at(-1)?.value ?? saved.start ?? typedCount(m, measures)) : '', target: shown(m, saved?.target) };
  });
  const [ids, setIds] = useState(() => {
    const week = weekRoutines(profile, routines).map((r) => r.id);
    return week.length ? week : routines.slice(0, 3).map((r) => r.id);
  });
  const [way, setWay] = useState<'find' | 'check'>(saved ? 'check' : 'find');
  const finding = kind !== null && kind !== 'own' && way === 'find';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { unit } = profile;
  const measure = kind ? aimOf(kind).measure : undefined;
  const start = measure && readCount(measure, counts.start, unit);
  const target = measure && readCount(measure, counts.target, unit);
  const asking: Asking | null = kind && { kind, words: text.trim(), start, target, routineIds: ids };
  const health = measure && [...measures].filter((m) => m.fromHealth && !m.deletedAt && m[measure] !== undefined).sort((a, b) => b.at - a.at)[0];
  const typed = measure && typedCount(measure, measures);

  const pick = (next: AimKind) => {
    const m = aimOf(next).measure;
    const last = m && typedCount(m, measures);
    setKind(next);
    setError(null);
    const mine = next === 'own' ? undefined : aims.find((a) => a.kind === next);
    setText(mine?.words ?? '');
    setCounts({ start: shown(m, mine?.checks.at(-1)?.value ?? last), target: shown(m, mine?.target) });
  };

  // Someone already losing weight carries on with the number they track.
  const choose = (next: AimKind) => pick(aims.find((a) => a.kind !== 'own' && choiceOf(a.kind) === next)?.kind ?? next);

  const go = async () => {
    if (!asking) return;
    const wrong = (counts.start.trim() && start === undefined) || (counts.target.trim() && target === undefined) ? 'Check that number. It doesn’t look right.' : problemWith(asking.kind, start, target);
    if (wrong) return setError(wrong);
    setBusy(true);
    setError(null);
    // A reminder still to come moves to the new date.
    const waiting = aims.find((a) => a.kind === asking.kind && a.kind !== 'own' && !isDue(a, now))?.reminderId;
    try {
      const id = await askAbout(asking);
      if (waiting) {
        const aim = useStore.getState().aims.find((a) => a.id === id)!;
        const reminderId = await remindAt(id, aim.checkAt).catch(() => null);
        useStore.getState().saveAim({ ...aim, reminderId: reminderId ?? undefined });
      }
      // Only a new number is worth an entry in Body measures.
      if (measure && start !== undefined && showCount(measure, start, unit) !== (typed === undefined ? '' : showCount(measure, typed, unit))) logMeasure({ at: Date.now(), [measure]: start });
      // Back to the goal's own page when this was opened from it.
      router.dismissTo({ pathname: '/ask-ai/[id]', params: { id } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
      setBusy(false);
    }
  };

  const off = !coachAvailable ? 'AI checks aren’t switched on yet.' : !signedIn ? 'Checking your routines uses AI on our server, so it needs an account. Finding a routine works without one.' : null;
  const gate = kind && !finding && (off ? <Card><T>{off}</T>{coachAvailable && <Button label="Sign in" onPress={() => router.push('/account')} />}</Card> : agreed ? null : <Agree />);
  return (
    <Screen
      footer={
        finding ? (
          <Button icon="target" label="Save as my goal" onPress={() => router.replace({ pathname: '/ask-ai/[id]', params: { id: keepGoal(kind) } })} />
        ) : kind && !gate ? (
          <View style={{ gap: 8 }}>
            {error && <T v="small" tone="soft">{error}</T>}
            <Button icon="ai" label={busy ? 'Reading your routines…' : ids.length ? `Review ${plural(ids.length, 'routine')}` : 'Pick a routine'} disabled={busy || !ids.length || (kind === 'own' && !text.trim())} onPress={() => void go()} />
          </View>
        ) : undefined
      }>
      <Columns>
        <>
          {!kind && aims.length > 0 && (
            <Card style={{ paddingVertical: 6 }}>
              {aims.map((a) => <LinkRow key={a.id} icon="ai" title={aimTitle(a)} detail={isDue(a, now) ? 'Time to check in' : `Check in on ${shortDate(a.checkAt)}`} onPress={() => router.push({ pathname: '/ask-ai/[id]', params: { id: a.id } })} />)}
            </Card>
          )}
          <T v="heading" header>{kind ? 'Your goal' : aims.length ? 'Change your goal' : 'What’s your goal?'}</T>
          {!kind && <T>{aims.length ? 'The same list as setup. Your week only changes if you say so.' : 'Pick one to find a routine for it, or to check the routines you have.'}</T>}
          <View accessibilityRole="radiogroup" accessibilityLabel="Goal" style={styles.grid}>
            {CHOICES.filter((a) => !kind || a.kind === choiceOf(kind)).map((a) => <Goal key={a.kind} {...a} on={!!(kind ?? aims[0]?.kind) && a.kind === choiceOf(kind ?? aims[0].kind)} onPress={() => choose(a.kind)} />)}
          </View>
          {kind && <Button kind="quiet" label="Pick a different goal" disabled={busy} onPress={() => setKind(null)} />}
          {kind && kind !== 'own' && <Segmented label="What to do" options={[{ value: 'find', label: 'Find a routine' }, { value: 'check', label: 'Check mine' }]} value={way} onChange={setWay} />}
          {!kind && agreed && (
            <Pressable accessibilityRole="button" onPress={() => useStore.setState({ askConsent: false })} style={styles.line}>
              <T v="small" tone="muted">Stop sharing with AI</T>
            </Pressable>
          )}
        </>
        {finding && <GoalFinds kind={kind} />}
        {gate}
        {kind && asking && !finding && !gate && (
          <>
            {measure && (
              <Card>
                {choiceOf(kind) === 'weight' ? <Segmented label="What to track" options={TRACKED} value={kind} onChange={pick} /> : <T v="strong">Body weight</T>}
                <Row>
                  <Count label="Now" suffix={measure === 'bodyFat' ? '%' : unit} value={counts.start} onChange={(v) => setCounts({ ...counts, start: v })} />
                  <Count label="Target, if you have one" suffix={measure === 'bodyFat' ? '%' : unit} value={counts.target} onChange={(v) => setCounts({ ...counts, target: v })} />
                </Row>
                {health && <T v="small" tone="muted">Apple Health says {showCount(measure, health[measure]!, unit)} on {shortDate(health.at)}. That stays on your phone, so type a number above if you want the AI to use one.</T>}
              </Card>
            )}
            <Card>
              <T v="strong">{kind === 'own' ? 'What would you like to work on?' : 'Anything to add?'}</T>
              <Field label={kind === 'own' ? 'Your goal' : 'Anything to add'} value={text} onChangeText={setText} multiline maxLength={300} placeholder={kind === 'own' ? 'Like “Be ready for a 10k in spring”' : 'Like “I can only train 3 days a week”'} style={{ minHeight: 72 }} />
              <T v="small" tone="muted">Please leave out names, medical details and medicines.</T>
            </Card>
            <Card>
              <T v="strong">Which routines?</T>
              {routines.length ? (
                <Picks label="Routines to review" options={routines.map((r) => ({ value: r.id, label: nameOf(r) }))} chosen={ids} onToggle={(id) => setIds(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id].slice(-7))} />
              ) : (
                <>
                  <T v="small">You need a routine for the AI to look at first.</T>
                  <Button kind="quiet" label="Explore routines" onPress={() => router.push('/ready')} />
                </>
              )}
            </Card>
            <Card>
              <T v="strong">Movements to leave out</T>
              <LeaveOut />
            </Card>
            <Sent asking={asking} />
          </>
        )}
      </Columns>
    </Screen>
  );
}

const TRACKED: { value: AimKind; label: string }[] = [{ value: 'weight', label: 'Body weight' }, { value: 'fat', label: 'Body fat %' }];

/** Asked once, before anything can be sent. */
function Agree() {
  const [adult, setAdult] = useState(false);
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <T v="heading" header>Before AI checks your routines</T>
      <T>The answers are written by AI: Claude, made by Anthropic in the US, or GLM through OpenRouter when Claude isn’t available.</T>
      <T><T v="strong">We send </T>your goal, the body fat or weight you type in, your experience, where you train, your routines, any movements to leave out, your recent sets and anything you write.</T>
      <T><T v="strong">We don’t send </T>your name, email, account or routine names, or anything from Apple Health. We also take names, phone numbers, addresses and dates out of what you write, but that can miss something, so please don’t put personal or medical details in.</T>
      <T v="small" tone="muted">AI can be wrong. This is general fitness coaching, not medical advice. You can take this back under My goal at any time.</T>
      <Row>
        <T v="strong" style={{ flex: 1 }}>I’m 18 or over</T>
        <Switchy label="I’m 18 or over" value={adult} onChange={setAdult} />
      </Row>
      <Row>
        <T v="strong" style={{ flex: 1 }}>Send my body measures and training to the AI for this</T>
        <Switchy label="Send my body measures and training to the AI for this" value={open} onChange={setOpen} />
      </Row>
      <Button label="Agree and continue" disabled={!adult || !open} onPress={() => useStore.setState({ askConsent: true })} />
      <LinkRow title="Privacy and terms" onPress={() => router.push('/legal')} />
    </Card>
  );
}

function Goal({ title, detail, icon, on, onPress }: (typeof AIMS)[number] & { on: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={onPress} style={({ pressed }) => [styles.goal, { backgroundColor: on ? t.tint : t.card, borderColor: on ? t.accent : t.line, opacity: pressed ? 0.8 : 1 }]}>
      <Icon name={icon} size={24} color={on ? t.accent : t.body} />
      <T v="strong">{title}</T>
      <T v="small" tone="muted">{detail}</T>
    </Pressable>
  );
}

function Count({ label, suffix, value, onChange }: { label: string; suffix: string; value: string; onChange: (v: string) => void }) {
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <T v="small">{label}</T>
      <Row style={{ gap: 6 }}>
        <Field label={`${label}, ${suffix}`} inputMode="decimal" maxLength={6} returnKeyType="done" value={value} onChangeText={onChange} style={{ flex: 1, minWidth: 0 }} />
        <T tone="muted">{suffix}</T>
      </Row>
    </View>
  );
}

/** The very text that goes out, apart from our own list of exercises. */
function Sent({ asking }: { asking: Asking }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const [names, setNames] = useState<string[]>([]);
  useEffect(() => void myNames().then(setNames), []);
  const { profile, routines, workouts } = useStore.getState();
  const { library, ...told } = askContext(asking, { profile: profile!, routines, workouts }, names);
  return (
    <Card>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open} onPress={() => setOpen(!open)} style={styles.line}>
        <T v="strong" style={{ flex: 1 }}>See exactly what’s sent</T>
        <Icon name={open ? 'up' : 'down'} size={18} color={t.muted} />
      </Pressable>
      {open && (
        <>
          <T v="small" tone="muted">Your routines go as numbers, without their names. We also send our list of {library.length} exercises you can do.</T>
          <T v="small">{JSON.stringify(told, null, 1).replace(/[{}[\]"]/g, '').replace(/,$/gm, '').replace(/^\s*\n/gm, '')}</T>
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  goal: { flexGrow: 1, flexBasis: '46%', minHeight: 118, borderRadius: 22, borderWidth: 1, padding: 14, gap: 4 },
  line: { minHeight: 44, flexDirection: 'row', alignItems: 'center' },
});
