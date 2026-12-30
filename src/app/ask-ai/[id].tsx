import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Poster } from '@/components/demo';
import { GoalFinds } from '@/components/goal-finds';
import { Icon } from '@/components/icon';
import { Button, Card, Columns, Confirm, Field, Row, Screen, Segmented, T } from '@/components/ui';
import { getExercise } from '@/data/exercises';
import { aimOf, aimTitle, askAgain, checkedIn, FEELS, healthFacts, isDue, madeLine, problemWith, progressLine, readCount, showCount, stillFits, withChanges } from '@/lib/ask';
import type { Aim, Change, Feel } from '@/lib/ask-types';
import { cancelReminder, remindAt } from '@/lib/check-in-alert';
import { coachAvailable } from '@/lib/coach';
import { dose, shortDate } from '@/lib/format';
import { logMeasure, useRecovery } from '@/lib/health-sync';
import { useNow } from '@/lib/hooks';
import { nameOf, restWords } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { estimateMinutes, listed } from '@/lib/training';
import type { Routine } from '@/lib/types';
import { offerUndo } from '@/lib/undo';

/** One goal: routines that fit it, what the AI said if asked, the changes to pick from, and the check-in a month later. */
export default function AimScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const aim = useStore((s) => s.aims.find((a) => a.id === id));
  if (!aim) return <Redirect href="/ask-ai" />;
  return <View key={`${aim.review?.at} ${aim.checks.length}`} style={{ flex: 1 }}><Answer aim={aim} /></View>;
}

function Answer({ aim }: { aim: Aim }) {
  const now = useNow(60_000);
  const profile = useStore((s) => s.profile)!;
  const routines = useStore((s) => s.routines);
  const recovery = useRecovery();
  const [asking, setAsking] = useState(false);
  // Changes already made when the page opens are summed up instead. Ones made now stay until next time, marked as done.
  const [before] = useState(() => aim.review?.changes.map((c) => !!c.used) ?? []);
  const { review } = aim;
  const due = isDue(aim, now);
  const check = () => router.push({ pathname: '/ask-ai', params: { goal: aim.id } });
  const find = (id: string) => routines.find((r) => r.id === id && listed(r));
  const open = (c: Change) => !c.used && stillFits(c, find(c.routineId), profile);
  const changes = review?.changes ?? [];
  const left = changes.filter(open);
  const made = changes.filter((c, i) => c.used && before[i]);
  const shown = changes.filter((c) => !made.includes(c));
  const { measure } = aimOf(aim.kind);
  const progress = progressLine(aim, profile.unit);
  const facts = recovery ? healthFacts(recovery) : [];

  const use = (picked: Change[]) => {
    const { updateRoutine, saveAim } = useStore.getState();
    const before = [...new Set(picked.map((c) => c.routineId))].flatMap((id) => find(id) ?? []);
    for (const r of before) updateRoutine(r.id, withChanges(r, picked.filter((c) => c.routineId === r.id)));
    const mark = (used: boolean) => {
      const latest = useStore.getState().aims.find((a) => a.id === aim.id);
      if (latest?.review && latest.review.at === review?.at) saveAim({ ...latest, review: { ...latest.review, changes: latest.review.changes.map((c, i) => (picked.includes(changes[i]) ? { ...c, used } : c)) } });
    };
    mark(true);
    offerUndo(picked.length === 1 ? 'Routine changed' : `${picked.length} changes made`, () => {
      for (const { id, items, restSeconds } of before) updateRoutine(id, { items, restSeconds });
      mark(false);
    });
  };

  return (
    <Screen
      footer={left.length > 1 && !due ? <Button icon="check" label={`Use all ${left.length} changes`} onPress={() => use(left)} /> : undefined}>
      <Columns>
        <>
          {due && <CheckIn aim={aim} />}
          <Card tinted>
            <T v="heading" header>{aimTitle(aim)}</T>
            {measure && aim.start !== undefined && !progress && <T v="strong">{showCount(measure, aim.start, profile.unit)} now{aim.target !== undefined && `, aiming for ${showCount(measure, aim.target, profile.unit)}`}</T>}
            {progress && <T v="strong">{progress}</T>}
            {review ? (
              <>
                <T>{review.summary}</T>
                <T v="small" tone="muted">Written by AI on {shortDate(review.at)}. It can be wrong, and it isn’t medical advice.</T>
              </>
            ) : (
              <T>Start one of these routines, or check whether the ones you have suit this goal.</T>
            )}
          </Card>
          {!due && <Button icon="ai" kind={review ? 'quiet' : 'primary'} label={review ? 'Check my routines again' : 'Check my routines'} onPress={check} />}
          {!!review?.ask && (
            <Card>
              <T v="strong">Ask a professional first</T>
              <T>{review.ask}</T>
            </Card>
          )}
          {made.length > 0 ? <Optimised made={made} all={changes} routines={routines} /> : !!review?.good.length && <Points title="Already working" icon="check" list={review.good} />}
        </>
        <>
          {!review && <GoalFinds kind={aim.kind} />}
          {shown.length > 0 && <T v="heading" header>Suggested changes</T>}
          {aim.routineIds.flatMap((id) => find(id) ?? []).map((r) => {
            const mine = shown.filter((c) => c.routineId === r.id);
            if (!mine.length) return null;
            const after = withChanges(r, mine.filter(open));
            const [was, will] = [estimateMinutes(r.items, r.restSeconds), estimateMinutes(after.items, after.restSeconds)];
            return (
              <Card key={r.id}>
                <Row>
                  <T v="strong" style={{ flex: 1, fontSize: 17 }}>{nameOf(r)}</T>
                  <T v="small" tone="muted">{was === will ? `${was} min` : `${was} min, then ${will}`}</T>
                </Row>
                {mine.map((c, i) => <Suggestion key={i} change={c} routine={r} open={open(c)} onUse={() => use([c])} />)}
              </Card>
            );
          })}
          {!!review?.habits.length && <Points title="Outside your workouts" icon="heart" list={review.habits} />}
          {facts.length > 0 && <Points title="From Apple Health" icon="lock" list={facts} note="Worked out on this phone. The AI didn’t see it." />}
          {!due && <Next aim={aim} />}
          <Button kind="quiet" icon="target" label="Change my goal" onPress={() => router.push('/ask-ai')} />
          <Button kind="quiet" icon="trash" label="Remove this goal" onPress={() => setAsking(true)} />
        </>
      </Columns>
      <Confirm
        open={asking}
        onClose={() => setAsking(false)}
        title="Remove this goal?"
        message="Your check-ins and any AI review go. Your routines stay as they are."
        action="Remove"
        onConfirm={() => {
          if (aim.reminderId) void cancelReminder(aim.reminderId);
          useStore.getState().deleteAim(aim.id);
        }}
      />
    </Screen>
  );
}

/** Takes the place of what was already working once changes have been made. */
function Optimised({ made, all, routines }: { made: Change[]; all: Change[]; routines: Routine[] }) {
  const t = useTheme();
  return (
    <Card tinted>
      <T v="heading" header>Workout optimised</T>
      <T>{made.length < all.length ? `${made.length} of ${all.length} suggested changes ${made.length === 1 ? 'is' : 'are'} in your routines.` : all.length === 1 ? 'The suggested change is in your routine.' : `All ${all.length} suggested changes are in your routines.`}</T>
      {[...new Set(made.map((c) => c.routineId))].map((id) => {
        const r = routines.find((x) => x.id === id);
        return (
          <View key={id} style={{ gap: 6 }}>
            {r && <T v="strong">{nameOf(r)}</T>}
            {made.filter((c) => c.routineId === id).map((c) => (
              <View key={madeLine(c)} style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ marginTop: 2 }}><Icon name="check" size={18} color={t.ink} /></View>
                <T style={{ flex: 1 }}>{madeLine(c)}</T>
              </View>
            ))}
          </View>
        );
      })}
    </Card>
  );
}

function Points({ title, icon, list, note }: { title: string; icon: 'check' | 'heart' | 'lock'; list: string[]; note?: string }) {
  const t = useTheme();
  return (
    <Card>
      <T v="strong">{title}</T>
      {list.map((x) => (
        <View key={x} style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ marginTop: 2 }}><Icon name={icon} size={18} color={t.accent} /></View>
          <T style={{ flex: 1 }}>{x}</T>
        </View>
      ))}
      {note && <T v="small" tone="muted">{note}</T>}
    </Card>
  );
}

const WORDS: Record<Change['kind'], string> = { swap: 'Swap', add: 'Add', remove: 'Take out', dose: 'Change', rest: 'Rest' };

function Suggestion({ change: c, routine, open, onUse }: { change: Change; routine: Routine; open: boolean; onUse: () => void }) {
  const t = useTheme();
  const from = c.exerciseId ? getExercise(c.exerciseId) : undefined;
  const to = c.toId ? getExercise(c.toId) : undefined;
  const shown = to ?? from;
  const item = routine.items.find((i) => i.exerciseId === c.exerciseId);
  const title = c.kind === 'rest' ? `Rest ${restWords(c.restSeconds!)} between sets` : c.kind === 'swap' ? `${from?.name} to ${to?.name}` : `${shown?.name}`;
  const numbers = c.kind === 'dose' && open && item ? `${dose(shown, item.sets, item.reps)} to ${dose(shown, c.sets!, c.reps!)}` : c.sets ? dose(shown, c.sets, c.reps!) : null;
  return (
    <View style={[styles.change, { borderColor: t.line }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {shown && <View style={styles.thumb}><Poster exercise={shown} compact /></View>}
        <View style={{ flex: 1 }}>
          <T v="label" tone="soft">{WORDS[c.kind]}</T>
          <T v="strong">{title}</T>
          {numbers && <T v="small" tone="muted">{numbers}</T>}
        </View>
      </View>
      <T v="small">{c.why}</T>
      {open ? <Button kind="quiet" label="Use this" onPress={onUse} style={{ minHeight: 44 }} /> : <T v="small" tone="soft">{c.used ? 'Done' : 'Your routine has changed since, so this no longer fits.'}</T>}
    </View>
  );
}

/** When to come back, with a reminder if they want one. */
function Next({ aim }: { aim: Aim }) {
  const [refused, setRefused] = useState(false);
  const { measure } = aimOf(aim.kind);
  const remind = async () => {
    const id = await remindAt(aim.id, aim.checkAt).catch(() => null);
    if (id) useStore.getState().saveAim({ ...aim, reminderId: id });
    else setRefused(true);
  };
  return (
    <Card>
      <T v="strong">Check in on {shortDate(aim.checkAt)}</T>
      <T v="small">{measure ? 'Measure again in the same way, at the same time of day, and add the new number here.' : 'Come back and say how it’s going.'}</T>
      {aim.reminderId ? <T v="small" tone="soft">Reminder set</T> : refused ? <T v="small" tone="soft">Notifications are off for this app. You can turn them on in your phone’s settings.</T> : <Button kind="quiet" icon="calendar" label="Remind me" onPress={() => void remind()} />}
    </Card>
  );
}

function CheckIn({ aim }: { aim: Aim }) {
  const unit = useStore((s) => s.profile!.unit);
  const signedIn = useStore((s) => s.signedIn);
  const consent = useStore((s) => s.askConsent);
  const routines = useStore((s) => s.routines);
  const asks = !!aim.review && coachAvailable && signedIn && consent && aim.routineIds.some((id) => routines.some((r) => r.id === id && listed(r)));
  const [text, setText] = useState('');
  const [feel, setFeel] = useState<Feel | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { measure } = aimOf(aim.kind);
  const value = measure && readCount(measure, text, unit);

  const save = async () => {
    const wrong = measure && (value === undefined ? 'Check that number. It doesn’t look right.' : problemWith(aim.kind, value, undefined));
    if (wrong) return setError(wrong);
    setBusy(true);
    setError(null);
    const next = checkedIn(aim, measure ? { value } : { feel: feel! });
    try {
      // Asked first, so a failed try can simply be made again.
      if (asks) await askAgain(next);
      else useStore.getState().saveAim(next);
      if (measure) logMeasure({ at: Date.now(), [measure]: value });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
      setBusy(false);
    }
  };

  return (
    <Card tinted>
      <T v="heading" header>How’s it going?</T>
      {measure ? (
        <>
          <T>{aim.start === undefined ? 'What is it now?' : `You started at ${showCount(measure, aim.start, unit)}. What is it now?`}</T>
          <Row>
            <Field label={measure === 'bodyFat' ? 'Body fat now, %' : `Weight now, ${unit}`} inputMode="decimal" maxLength={6} returnKeyType="done" value={text} onChangeText={setText} style={{ flex: 1 }} />
            <T tone="muted">{measure === 'bodyFat' ? '%' : unit}</T>
          </Row>
        </>
      ) : (
        <Segmented label="How it’s going" options={FEELS} value={feel ?? ('' as Feel)} onChange={setFeel} />
      )}
      {error && <T v="small" tone="soft">{error}</T>}
      <Button icon={asks ? 'ai' : 'check'} label={busy ? 'Reading your last month…' : asks ? 'Save and review again' : 'Save'} disabled={busy || (measure ? !text.trim() : !feel)} onPress={() => void save()} />
      <Button kind="quiet" label="Ask me next week" onPress={() => useStore.getState().saveAim({ ...aim, checkAt: Date.now() + 7 * 86_400_000, reminderId: undefined })} />
    </Card>
  );
}

const styles = StyleSheet.create({
  change: { borderTopWidth: 1, paddingTop: 12, gap: 8 },
  thumb: { width: 72, height: 52, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000' },
});
