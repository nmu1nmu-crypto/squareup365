import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { getExercise } from '@/data/exercises';
import { dose } from '@/lib/format';
import { useBySession } from '@/lib/hooks';
import { WEEKDAYS } from '@/lib/options';
import { changeItem, EMPTY_TITLE, indexOfItem, infoOf, nameOf, pairItem, sessionNames, sourceOf } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { partnerOf, runAt } from '@/lib/superset';
import { offerUndo } from '@/lib/undo';
import { listed, startSets, targetReps } from '@/lib/training';
import type { PlanItem, Routine } from '@/lib/types';
import { daysOf, planFor, roundOf, thisWeek, type SessionDay, type WeekDay, type When } from '@/lib/week';
import { DayPicker, SessionPicker } from './choices';
import { DragList } from './drag-list';
import { Dose } from './dose';
import { ShareWays } from './share-sheet';
import { Sheet, SheetRow } from './sheet';
import { Button, IconButton, Segmented, T } from './ui';

type Scope = 'once' | 'every';
/** A day in the week, or a session with no date. */
type Spot = WeekDay | SessionDay;
const isSession = (day: Spot): day is SessionDay => 'n' in day;
const dayName = (day: Spot) => (isSession(day) ? 'this time' : day.today ? 'today' : WEEKDAYS[day.weekday]);

/** Picks the routine for a day: one of yours or rest, with a way to Explore for more. */
export function ChangeDaySheet({ day, onClose }: { day: Spot | null; onClose: () => void }) {
  // Kept while it fades out, so its words don't vanish. A new day starts with the usual choice again.
  const [last, setLast] = useState(day);
  const [scope, setScope] = useState<Scope>('once');
  if (day && day !== last) {
    setLast(day);
    if (day.at !== last?.at) setScope('once');
  }
  const shown = day ?? last;
  return shown && <ChangeDay open={!!day} day={shown} scope={scope} setScope={setScope} onClose={onClose} />;
}

function ChangeDay({ open, day, scope, setScope, onClose }: { open: boolean; day: Spot; scope: Scope; setScope: (s: Scope) => void; onClose: () => void }) {
  const profile = useStore((s) => s.profile)!;
  const routines = useStore((s) => s.routines).filter(listed);
  const usual = profile.week?.days[day.weekday] ?? null;
  const current = scope === 'every' ? usual : (day.routine?.id ?? null);
  const session = isSession(day);
  const only = profile.week?.days.filter((id) => routines.some((r) => r.id === id)).length === 1;
  const pick = (id: string | null) => {
    const { changeDay, moveDay, workouts } = useStore.getState();
    // Catching up on a missed day moves it, so it isn't planned twice.
    const missed = !isSession(day) && scope === 'once' && id && !day.routine && thisWeek({ profile, routines }, workouts).find((d) => d.past && !d.workout && d.routine?.id === id);
    if (missed) moveDay(missed.at, day.at);
    else if (id !== current) changeDay(day.at, id, scope === 'every');
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={session ? `Session ${day.n}` : day.today ? 'Today’s routine' : `${WEEKDAYS[day.weekday]}’s routine`}>
      <Segmented label="For how long" options={[{ value: 'once', label: session ? 'Just this time' : day.today ? 'Just today' : `This ${WEEKDAYS[day.weekday]}` }, { value: 'every', label: session ? 'Every time' : `Every ${WEEKDAYS[day.weekday]}` }]} value={scope} onChange={setScope} />
      {routines.length > 0 && (
        <View>
          <T v="strong">My routines</T>
          {routines.map((r, i) => <SheetRow key={r.id} first={i === 0} icon={sourceOf(r).icon} on={r.id === current} title={nameOf(r)} detail={`${infoOf(r.items, r.restSeconds)}\n${sourceOf(r).label}`} onPress={() => pick(r.id)} />)}
        </View>
      )}
      {session ? scope === 'every' && !only && <SheetRow first icon="trash" title="Take this session out" detail="The routine stays in your list" onPress={() => pick(null)} /> : <SheetRow first icon="moon" on={current === null} title={day.today ? 'Rest today' : `Make ${WEEKDAYS[day.weekday]} a rest day`} onPress={() => pick(null)} />}
      <SheetRow first icon="explore" title="Explore ready-made routines" detail={`Add one, then choose its ${session ? 'sessions' : 'days'}`} onPress={() => { onClose(); router.push('/ready'); }} />
    </Sheet>
  );
}

type WhenProps = { routine: Routine; onSaved?: () => void; label?: string };
/** Chooses when a routine is done: on which days, or in which sessions. */
export function RoutineDays(p: WhenProps) {
  return useBySession() ? <InSessions {...p} /> : <OnDays {...p} />;
}

function InSessions({ routine, onSaved, label = 'Save sessions' }: WhenProps) {
  const profile = useStore((s) => s.profile)!;
  const routines = useStore((s) => s.routines);
  const [edit, setEdit] = useState<{ slots: number[]; extra: number } | null>(null);
  // The usual routine of each session. A change for this round only doesn't count here.
  const sessions = roundOf({ profile, routines }, []).sessions.map((d) => ({ slot: d.weekday, n: d.n, usual: routines.find((r) => r.id === profile.week?.days[d.weekday])! }));
  const saved = sessions.filter((d) => d.usual.id === routine.id).map((d) => d.slot);
  const { slots, extra } = edit ?? { slots: saved, extra: 0 };
  const changed = slots.join() !== saved.join() || extra > 0;
  const replaced = sessions.filter((d) => slots.includes(d.slot) && d.usual.id !== routine.id).map((d) => `${nameOf(d.usual)} in session ${d.n}`);
  const gone = sessions.filter((d) => saved.includes(d.slot) && !slots.includes(d.slot)).map((d) => d.n);
  const renumbers = gone.length > 0 && (extra > 0 || sessions.length > Math.max(...gone));
  return (
    <View style={{ gap: 12 }}>
      {/* In a sheet, its title already asks which ones. */}
      {!onSaved && <T v="strong">Sessions</T>}
      <SessionPicker sessions={sessions} value={slots} extra={extra} room={7 - sessions.length} onChange={(s, e) => setEdit({ slots: s, extra: e })} />
      {!sessions.length && !extra && <T v="small" tone="muted">Tap the plus to make this your first session.</T>}
      {replaced.length > 0 && <T v="small" tone="soft">Replaces {replaced.join(', ')}.</T>}
      {gone.length > 0 && <T v="small" tone="soft">Takes out {sessionNames(gone).toLowerCase()}.{renumbers && ' The ones after move up.'}</T>}
      {(changed || !!onSaved) && <Button label={label} disabled={!changed} onPress={() => { useStore.getState().setRoutineSessions(routine.id, slots, extra); setEdit(null); onSaved?.(); }} />}
    </View>
  );
}

/** Chooses the weekdays for a routine, and says which ones it would take over. */
function OnDays({ routine, onSaved, label = 'Save days' }: WhenProps) {
  const profile = useStore((s) => s.profile)!;
  const routines = useStore((s) => s.routines);
  const saved = daysOf(profile, routine.id);
  const [picked, setPicked] = useState<number[] | null>(null);
  const days = picked ?? saved;
  const changed = days.join() !== saved.join();
  const replaced = days.flatMap((d) => {
    const other = routines.find((r) => r.id === profile.week?.days[d] && r.id !== routine.id && listed(r));
    return other ? [`${nameOf(other)} on ${WEEKDAYS[d]}`] : [];
  });
  return (
    <View style={{ gap: 12 }}>
      <DayPicker value={days} max={7} onChange={setPicked} />
      {replaced.length > 0 && <T v="small" tone="soft">Replaces {replaced.join(', ')}.</T>}
      {(changed || !!onSaved) && <Button label={label} disabled={!changed} onPress={() => { useStore.getState().setRoutineDays(routine.id, days); setPicked(null); onSaved?.(); }} />}
    </View>
  );
}

/** Puts a routine away, and offers to bring it straight back. */
export function archive(r: Routine) {
  useStore.getState().archiveRoutine(r.id);
  offerUndo(`${nameOf(r)} archived`, () => useStore.getState().restoreRoutine(r.id));
}

/** Which routine a sheet is about, and what it opens on. `added` is for one that was just copied in, so it asks for days. */
export type RoutineChoice = { id: string; mode: 'menu' | 'days' | 'added' | 'delete' | 'share' };

/** Everything you can do with a routine in your list. `editing` leaves out what its own page already shows. */
export function RoutineSheet({ choice, editing, onClose }: { choice: RoutineChoice | null; editing?: boolean; onClose: () => void }) {
  const [last, setLast] = useState(choice);
  const [mode, setMode] = useState(choice?.mode);
  if (choice && choice !== last) {
    setLast(choice);
    setMode(choice.mode);
  }
  const routines = useStore((s) => s.routines);
  const active = useStore((s) => s.active);
  // Found even once it is archived or deleted, so the words stay while the sheet fades out.
  const r = routines.find((x) => x.id === last?.id);
  const bySession = useBySession();
  if (!r) return null;
  const { startRoutine, createRoutine, deleteRoutine } = useStore.getState();
  const free = !editing && !active && r.items.length > 0;
  const then = (act: () => void) => () => {
    act();
    onClose();
  };
  const name = nameOf(r);
  const words = {
    menu: { title: name, detail: `${infoOf(r.items, r.restSeconds)}. ${sourceOf(r).label}.` },
    days: { title: name, detail: bySession ? 'Which sessions is it?' : 'Which days do you do it on?' },
    added: { title: 'Added to your routines', detail: `Put ${name} in your ${bySession ? 'sessions' : 'week'}?` },
    share: { title: `Share ${name}`, detail: infoOf(r.items, r.restSeconds) },
    delete: { title: `Delete ${name}?`, detail: 'This can’t be undone. Workouts you already did with it stay in your history.' },
  }[mode ?? 'menu'];
  return (
    <Sheet open={!!choice} onClose={onClose} {...words}>
      {mode === 'delete' ? (
        <>
          <Button kind="danger" icon="trash" label="Delete" onPress={then(() => deleteRoutine(r.id))} />
          {!r.archived && <Button kind="quiet" icon="archive" label="Archive it instead" onPress={then(() => archive(r))} />}
          <Button kind="quiet" label="Cancel" onPress={onClose} />
        </>
      ) : mode === 'days' || mode === 'added' ? (
        <>
          <RoutineDays routine={r} label="Save" onSaved={onClose} />
          <Button kind="quiet" label={mode === 'added' ? 'Not now, just keep it in the list' : 'Cancel'} onPress={onClose} />
        </>
      ) : mode === 'share' ? (
        <ShareWays routine={r} onDone={onClose} />
      ) : (
        <View>
          {free && <SheetRow first icon="play" title="Start now" onPress={then(() => { startRoutine(r.id); router.navigate('/'); })} />}
          {!editing && <SheetRow first={!free} icon="today" title={`Choose its ${bySession ? 'sessions' : 'days'}`} onPress={() => setMode('days')} />}
          {!editing && <SheetRow icon="edit" title="Edit name and exercises" onPress={then(() => router.push({ pathname: '/routine/[id]', params: { id: r.id } }))} />}
          {!editing && r.items.length > 0 && <SheetRow icon="share" title="Share" detail="Send a link or a list" onPress={() => setMode('share')} />}
          <SheetRow first={editing} icon="copy" title="Make a copy" detail="To change without touching this one" onPress={then(() => router.push({ pathname: '/routine/[id]', params: { id: createRoutine({ title: `${name} copy`, items: r.items, restSeconds: r.restSeconds }) } }))} />
          <SheetRow icon="archive" title="Archive" detail="Moves to your Archived list" onPress={then(() => archive(r))} />
          <SheetRow icon="trash" title="Delete" onPress={() => setMode('delete')} />
        </View>
      )}
    </Sheet>
  );
}

/** Every way to start a workout straight away. */
export function QuickStartSheet({ open, week, onClose }: { open: boolean; week: Spot[]; onClose: () => void }) {
  const all = useStore((s) => s.routines);
  const { startRoutine, start } = useStore.getState();
  const then = (act: () => void) => () => {
    onClose();
    act();
  };
  // What is planned comes first, soonest first, then the rest of the list.
  const planned = week.filter((d) => d.routine?.items.length && !d.workout && !d.past);
  const rows = [...new Set([...planned.map((d) => d.routine!), ...all.filter((r) => listed(r) && r.items.length)])];
  const when = (r: Routine) => {
    const day = planned.find((d) => d.routine === r);
    return day ? `${isSession(day) ? `Session ${day.n}` : day.today ? 'Today' : WEEKDAYS[day.weekday]}, ` : '';
  };
  return (
    <Sheet open={open} onClose={onClose} title="Quick start" detail="Tap a routine and it begins.">
      <View>
        {rows.map((r, i) => <SheetRow key={r.id} first={i === 0} icon="play" title={nameOf(r)} detail={`${when(r)}${infoOf(r.items, r.restSeconds)}`} onPress={then(() => startRoutine(r.id))} />)}
        <SheetRow first={!rows.length} icon="plus" title="Empty workout" detail="Add exercises as you go" onPress={then(() => { start({ title: EMPTY_TITLE, items: [] }); router.push('/add-exercise'); })} />
        <SheetRow icon="spark" title="Pick for me" detail="From your goal, time and equipment" onPress={then(() => router.push({ pathname: '/trainer', params: { way: 'pick' } }))} />
      </View>
    </Sheet>
  );
}

/** Puts the sessions in another order, or begins again at the first one. */
export function SessionOrderSheet({ open, sessions, started, onClose }: { open: boolean; sessions: SessionDay[]; started: boolean; onClose: () => void }) {
  const { moveSession, startRound } = useStore.getState();
  return (
    <Sheet open={open} onClose={onClose} title="Change the order" detail="Drag a session, or use the arrows.">
      <DragList items={sessions} keyOf={(d) => d.at} onMove={moveSession}>
        {(d, i, handle) => (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 56 }}>
            {handle}
            <View style={{ flex: 1 }}>
              <T v="strong">{nameOf(d.routine)}</T>
              <T v="small" tone="muted">Session {d.n}{d.workout ? ', done' : ''}</T>
            </View>
            <IconButton icon="up" label={`Move ${nameOf(d.routine)} earlier`} disabled={i === 0} onPress={() => moveSession(i, i - 1)} />
            <IconButton icon="down" label={`Move ${nameOf(d.routine)} later`} disabled={i === sessions.length - 1} onPress={() => moveSession(i, i + 1)} />
          </View>
        )}
      </DragList>
      {started && <SheetRow first icon="repeat" title="Start again at session 1" detail="Workouts you did stay in your history" onPress={() => { const { week } = useStore.getState().profile!; startRound(); onClose(); offerUndo('Back to session 1', () => useStore.getState().updateProfile({ week })); }} />}
      <Button label="Done" onPress={onClose} />
    </Sheet>
  );
}

/** One exercise on a day: change how much, swap it, join it as a superset or take it out, for that day or for good. */
export function DayItemSheet({ day, item, copy, onClose }: { day: Spot; item: PlanItem | null; copy: number; onClose: () => void }) {
  const [last, setLast] = useState(item);
  const [scope, setScope] = useState<Scope>('once');
  const [amount, setAmount] = useState<Partial<PlanItem>>({});
  if (item && item !== last) {
    setLast(item);
    setScope('once');
    setAmount({});
  }
  const shown = item ?? last;
  const ex = shown && getExercise(shown.exerciseId);
  if (!shown || !ex || !day.routine) return null;
  const every = scope === 'every';
  const change = (c: Partial<PlanItem> | null) => {
    useStore.getState().editDay(day.at, every, (items) => changeItem(items, shown.exerciseId, copy, c));
    onClose();
  };
  // The list this changes: the routine's own can differ from the day's.
  const list = every ? day.routine.items : day.items;
  const at = indexOfItem(list, shown.exerciseId, copy);
  const joined = at >= 0 && runAt(list, at).length > 1;
  const other = partnerOf(list, at);
  const partner = other === null ? undefined : getExercise(list[other].exerciseId);
  // Keeps a new amount that wasn't saved yet.
  const pair = (withId: string | null) => {
    useStore.getState().editDay(day.at, every, (items) => changeItem(pairItem(items, shown.exerciseId, copy, withId), shown.exerciseId, copy, amount));
    onClose();
  };
  return (
    <Sheet open={!!item} onClose={onClose} title={ex.name} detail={dose(ex, shown.sets, shown.reps)}>
      <ScopePicker when={dayName(day)} routine={day.routine} value={scope} onChange={setScope} />
      <Dose exercise={ex} value={{ ...shown, ...amount }} onChange={(c) => setAmount({ ...amount, ...c })} />
      {Object.keys(amount).length > 0 && <Button label="Save" onPress={() => change(amount)} />}
      <View>
        <SheetRow first icon="swap" title="Swap for another exercise" onPress={() => { onClose(); router.push({ pathname: '/add-exercise', params: { day: String(day.at), swap: shown.exerciseId, copy: String(copy), ...(every && { every: '1' }) } }); }} />
        {partner && <SheetRow icon="link" title={`Superset with ${partner.name}`} detail="Back to back, then one rest" onPress={() => pair(partner.id)} />}
        {joined && <SheetRow icon="unlink" title="Take out of the superset" onPress={() => pair(null)} />}
        <SheetRow icon="trash" title={every ? `Remove from ${nameOf(day.routine)}` : `Remove ${isSession(day) ? 'this time' : day.today ? 'for today' : `this ${WEEKDAYS[day.weekday]}`}`} onPress={() => change(null)} />
      </View>
    </Sheet>
  );
}

function ScopePicker({ when, routine, value, onChange }: { when: string; routine: Routine; value: Scope; onChange: (s: Scope) => void }) {
  return (
    <View style={{ gap: 6 }}>
      <Segmented label="For how long" options={[{ value: 'once', label: `Just ${when}` }, { value: 'every', label: 'Every time' }]} value={value} onChange={onChange} />
      <T v="small" tone="muted">{value === 'every' ? `Changes ${nameOf(routine)} itself, for every time you do it.` : `${nameOf(routine)} stays the same next time.`}</T>
    </View>
  );
}

/** After picking an exercise to add to a day: how much of it, and for that day or for good. */
export function AddToDaySheet({ at, exerciseId, onClose, onAdded }: { at: When; exerciseId: string | null; onClose: () => void; onAdded: () => void }) {
  const profile = useStore((s) => s.profile)!;
  const routines = useStore((s) => s.routines);
  const [scope, setScope] = useState<Scope>('once');
  const [last, setLast] = useState(exerciseId);
  const [amount, setAmount] = useState<Partial<PlanItem>>({});
  if (exerciseId && exerciseId !== last) {
    setLast(exerciseId);
    setAmount({});
  }
  const ex = getExercise(exerciseId ?? last ?? '');
  const day = planFor(at, { profile, routines });
  if (!ex || !day.routine) return null;
  const session = typeof day.at === 'string';
  const name = session ? 'this session' : day.at === new Date().setHours(0, 0, 0, 0) ? 'today' : WEEKDAYS[day.weekday];
  const value = { sets: startSets(ex), reps: targetReps(ex, profile), ...amount };
  return (
    <Sheet open={!!exerciseId} onClose={onClose} title={`Add ${ex.name}`}>
      <Dose exercise={ex} value={value} onChange={(c) => setAmount({ ...amount, ...c })} />
      <ScopePicker when={session ? 'this time' : name} routine={day.routine} value={scope} onChange={setScope} />
      <Button icon="plus" label={scope === 'once' ? `Add to ${name}` : `Add to ${nameOf(day.routine)}`} onPress={() => { useStore.getState().editDay(at, scope === 'every', (items) => (items.some((i) => i.exerciseId === ex.id) ? items : [...items, { exerciseId: ex.id, ...value }])); onAdded(); }} />
    </Sheet>
  );
}

/** From an exercise's page: puts it in the workout you are doing, or one of your routines. */
export function AddToRoutineSheet({ exerciseId, open, onClose }: { exerciseId: string; open: boolean; onClose: () => void }) {
  const routines = useStore((s) => s.routines).filter(listed);
  const active = useStore((s) => s.active);
  const now = !!active && !active.exercises.some((e) => e.exerciseId === exerciseId);
  const [added, setAdded] = useState<string | null>(null);
  const to = routines.find((r) => r.id === added);
  const close = () => {
    setAdded(null);
    onClose();
  };
  const add = (id: string) => {
    useStore.getState().addToRoutine(id, exerciseId);
    setAdded(id);
  };
  const see = (id: string) => {
    close();
    router.push({ pathname: '/routine/[id]', params: { id } });
  };
  const name = getExercise(exerciseId)?.name ?? 'Exercise';
  return (
    <Sheet open={open} onClose={close} title={to ? `Added to ${nameOf(to)}` : 'Add to'} detail={to ? 'Open it to change the sets and reps or the order.' : name}>
      {to ? (
        <>
          <Button label={`Open ${nameOf(to)}`} onPress={() => see(to.id)} />
          <Button kind="quiet" label="Done" onPress={close} />
        </>
      ) : (
        <View>
          {now && <SheetRow first icon="play" title="The workout you’re doing now" onPress={() => { useStore.getState().addExercise(exerciseId); close(); router.dismissTo('/'); }} />}
          {routines.map((r, i) => <SheetRow key={r.id} first={i === 0 && !now} icon={sourceOf(r).icon} title={nameOf(r)} detail={r.items.some((x) => x.exerciseId === exerciseId) ? 'Already has this exercise' : infoOf(r.items, r.restSeconds)} onPress={() => (r.items.some((x) => x.exerciseId === exerciseId) ? see(r.id) : add(r.id))} />)}
          <SheetRow first={!routines.length && !now} icon="plus" title="New routine" detail="Starts with this exercise" onPress={() => { const id = useStore.getState().createRoutine(); useStore.getState().addToRoutine(id, exerciseId); see(id); }} />
        </View>
      )}
    </Sheet>
  );
}
