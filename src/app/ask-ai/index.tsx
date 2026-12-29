import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '@/components/icon';
import { LeaveOut } from '@/components/leave-out';
import { Figure } from '@/components/figure';
import { Button, Card, Columns, Field, LinkRow, Picks, Row, Screen, Segmented, Switchy, T } from '@/components/ui';
import { AIMS, aimOf, aimTitle, askAbout, askContext, isDue, problemWith, readCount, showCount, typedCount, type Asking } from '@/lib/ask';
import type { AimKind } from '@/lib/ask-types';
import { coachAvailable } from '@/lib/coach';
import { plural, shortDate, toUnit } from '@/lib/format';
import { logMeasure } from '@/lib/health-sync';
import { daysAWeek, routinesFor } from '@/lib/goal-match';
import { useNow } from '@/lib/hooks';
import { readyLead } from '@/lib/lead';
import { nameOf } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { listed } from '@/lib/training';
import { myNames } from '@/lib/user';
import { weekRoutines } from '@/lib/week';

/** Pick a goal and some routines, and the AI suggests changes. Nothing changes until you say so. */
export default function AskAi() {
  const now = useNow(60_000);
  const profile = useStore((s) => s.profile)!;
  const routines = useStore((s) => s.routines).filter((r) => listed(r) && r.items.length > 0);
  const aims = useStore((s) => s.aims);
  const measures = useStore((s) => s.measures);
  const agreed = useStore((s) => s.askConsent);
  const signedIn = useStore((s) => s.signedIn);
  const [kind, setKind] = useState<AimKind | null>(null);
  const [text, setText] = useState('');
  const [counts, setCounts] = useState({ start: '', target: '' });
  const [ids, setIds] = useState(() => {
    const week = weekRoutines(profile, routines).map((r) => r.id);
    return week.length ? week : routines.slice(0, 3).map((r) => r.id);
  });
  const [way, setWay] = useState<'find' | 'check'>(routines.length ? 'check' : 'find');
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
    setCounts({ start: last === undefined ? '' : String(Math.round((m === 'kg' ? toUnit(last, unit) : last) * 10) / 10), target: '' });
  };

  const go = async () => {
    if (!asking) return;
    const wrong = (counts.start.trim() && start === undefined) || (counts.target.trim() && target === undefined) ? 'Check that number. It doesn’t look right.' : problemWith(asking.kind, start, target);
    if (wrong) return setError(wrong);
    setBusy(true);
    setError(null);
    try {
      const id = await askAbout(asking);
      // Only a new number is worth an entry in Body measures.
      if (measure && start !== undefined && showCount(measure, start, unit) !== (typed === undefined ? '' : showCount(measure, typed, unit))) logMeasure({ at: Date.now(), [measure]: start });
      router.replace({ pathname: '/ask-ai/[id]', params: { id } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
      setBusy(false);
    }
  };

  const off = !coachAvailable ? 'Ask AI isn’t switched on yet.' : !signedIn ? 'Ask AI runs on our server, so it needs an account. The rest of the app works without one.' : null;
  const gate = kind && !finding && (off ? <Card><T>{off}</T>{coachAvailable && <Button label="Sign in" onPress={() => router.push('/account')} />}</Card> : agreed ? null : <Agree />);
  return (
    <Screen
      footer={
        kind && !finding && !gate ? (
          <View style={{ gap: 8 }}>
            {error && <T v="small" tone="soft">{error}</T>}
            <Button icon="ai" label={busy ? 'Reading your routines…' : ids.length ? `Review ${plural(ids.length, 'routine')}` : 'Pick a routine'} disabled={busy || !ids.length || (kind === 'own' && !text.trim())} onPress={() => void go()} />
          </View>
        ) : undefined
      }>
      <Columns>
        <>
          {aims.length > 0 && (
            <Card style={{ paddingVertical: 6 }}>
              {aims.map((a) => <LinkRow key={a.id} icon="ai" title={aimTitle(a)} detail={isDue(a, now) ? 'Time to check in' : `Check in on ${shortDate(a.checkAt)}`} onPress={() => router.push({ pathname: '/ask-ai/[id]', params: { id: a.id } })} />)}
            </Card>
          )}
          <T v="heading" header>{kind ? 'Your goal' : aims.length ? 'Start another goal' : 'What’s your goal?'}</T>
          {!kind && <T>Pick one to find a routine for it, or to check the routines you have.</T>}
          <View accessibilityRole="radiogroup" accessibilityLabel="Goal" style={styles.grid}>
            {AIMS.filter((a) => !kind || a.kind === kind).map((a) => <Goal key={a.kind} {...a} on={a.kind === kind} onPress={() => pick(a.kind)} />)}
          </View>
          {kind && <Button kind="quiet" label="Pick a different goal" disabled={busy} onPress={() => setKind(null)} />}
          {kind && kind !== 'own' && <Segmented label="What to do" options={[{ value: 'find', label: 'Find a routine' }, { value: 'check', label: 'Check mine' }]} value={way} onChange={setWay} />}
          {!kind && agreed && (
            <Pressable accessibilityRole="button" onPress={() => useStore.setState({ askConsent: false })} style={styles.line}>
              <T v="small" tone="muted">Stop sharing with Ask AI</T>
            </Pressable>
          )}
        </>
        {finding && <Found kind={kind} />}
        {gate}
        {kind && asking && !finding && !gate && (
          <>
            {measure && (
              <Card>
                <T v="strong">{measure === 'bodyFat' ? 'Body fat' : 'Body weight'}</T>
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

/** Ready-made routines for the goal, picked on the phone. */
function Found({ kind }: { kind: AimKind }) {
  const t = useTheme();
  const profile = useStore((s) => s.profile)!;
  const found = routinesFor(kind, profile);
  return (
    <>
      <T v="heading" header>{found.length ? 'Good fits for you' : 'Nothing fits your equipment'}</T>
      <T v="small">Matched to your goal, level, days and equipment. No AI, and nothing leaves your phone.</T>
      {found.slice(0, 4).map((r, i) => (
        <Pressable key={r.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/ready/[id]', params: { id: r.id } })} style={({ pressed }) => [styles.found, { backgroundColor: t.card, borderColor: i ? t.line : t.accent, opacity: pressed ? 0.8 : 1 }]}>
          <View style={[styles.thumb, { backgroundColor: t.inset }]}><Figure exerciseId={readyLead(r.id)} width={84} height={84} /></View>
          <View style={{ flex: 1, gap: 2 }}>
            {!i && <T v="label" tone="accent">Best fit</T>}
            <T v="strong" style={{ fontSize: 17 }}>{r.title}</T>
            <T v="small" tone="soft">{r.level ?? 'All levels'}, {daysAWeek(r)} days a week</T>
            <T v="small" tone="muted">{r.note}</T>
          </View>
        </Pressable>
      ))}
      <Button kind="quiet" icon="explore" label="See all routines" onPress={() => router.push('/ready')} />
    </>
  );
}

/** Asked once, before anything can be sent. */
function Agree() {
  const [adult, setAdult] = useState(false);
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <T v="heading" header>Before you ask AI</T>
      <T>The answers are written by AI: Claude, made by Anthropic in the US, or GLM through OpenRouter when Claude isn’t available.</T>
      <T><T v="strong">We send </T>your goal, the body fat or weight you type in, your experience, where you train, your routines, any movements to leave out, your recent sets and anything you write.</T>
      <T><T v="strong">We don’t send </T>your name, email, account or routine names, or anything from Apple Health. We also take names, phone numbers, addresses and dates out of what you write, but that can miss something, so please don’t put personal or medical details in.</T>
      <T v="small" tone="muted">AI can be wrong. This is general fitness coaching, not medical advice. You can take this back under Ask AI at any time.</T>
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
  found: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 24, borderWidth: 1, padding: 10 },
  thumb: { width: 84, height: 84, borderRadius: 18, overflow: 'hidden' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  goal: { flexGrow: 1, flexBasis: '46%', minHeight: 118, borderRadius: 22, borderWidth: 1, padding: 14, gap: 4 },
  line: { minHeight: 44, flexDirection: 'row', alignItems: 'center' },
});
