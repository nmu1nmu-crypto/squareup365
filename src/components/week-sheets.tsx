import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { getExercise } from '@/data/exercises';
import { READY_ROUTINES } from '@/data/routines';
import { dose } from '@/lib/format';
import { useNow } from '@/lib/hooks';
import { WEEKDAYS } from '@/lib/options';
import { changeItem, copyOf, dayNames, infoOf, nameOf, sourceOf } from '@/lib/routine';
import { useStore } from '@/lib/store';
import { startSets, targetReps } from '@/lib/training';
import type { PlanItem, Routine } from '@/lib/types';
import { daysOf, planFor, thisWeek, type WeekDay } from '@/lib/week';
import { DayPicker } from './choices';
import { Dose } from './dose';
import { Sheet, SheetRow } from './sheet';
import { Button, Segmented, T } from './ui';

type Scope = 'once' | 'every';
const dayName = (day: { today: boolean; weekday: number }) => (day.today ? 'today' : WEEKDAYS[day.weekday]);

/** Picks the routine for a day: one of yours, a ready-made one, or rest. */
export function ChangeDaySheet({ day, onClose, every = false }: { day: WeekDay | null; onClose: () => void; every?: boolean }) {
  // Kept while it fades out, so its words don't vanish. A new day starts with the usual choice again.
  const [last, setLast] = useState(day);
  const [scope, setScope] = useState<Scope>(every ? 'every' : 'once');
  if (day && day !== last) {
    setLast(day);
    if (day.at !== last?.at) setScope(every ? 'every' : 'once');
  }
  const shown = day ?? last;
  return shown && <ChangeDay open={!!day} day={shown} scope={scope} setScope={setScope} onClose={onClose} />;
}

function ChangeDay({ open, day, scope, setScope, onClose }: { open: boolean; day: WeekDay; scope: Scope; setScope: (s: Scope) => void; onClose: () => void }) {
  const profile = useStore((s) => s.profile)!;
  const routines = useStore((s) => s.routines).filter((r) => !r.deletedAt);
  const ready = READY_ROUTINES.filter((r) => !routines.some((x) => x.readyId === r.id));
  const usual = profile.week?.days[day.weekday] ?? null;
  const current = scope === 'every' ? usual : (day.routine?.id ?? null);
  const pick = (id: string | null) => {
    const { changeDay, moveDay, workouts } = useStore.getState();
    // Catching up on a missed day moves it, so it isn't planned twice.
    const missed = scope === 'once' && id && !day.routine && thisWeek({ profile, routines }, workouts).find((d) => d.past && !d.workout && d.routine?.id === id);
    if (missed) moveDay(missed.at, day.at);
    else if (id !== current) changeDay(day.at, id, scope === 'every');
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={day.today ? 'Today’s routine' : `${WEEKDAYS[day.weekday]}’s routine`}>
      <Segmented label="For how long" options={[{ value: 'once', label: day.today ? 'Just today' : `This ${WEEKDAYS[day.weekday]}` }, { value: 'every', label: `Every ${WEEKDAYS[day.weekday]}` }]} value={scope} onChange={setScope} />
      {routines.length > 0 && (
        <View>
          <T v="strong">My routines</T>
          {routines.map((r, i) => <SheetRow key={r.id} first={i === 0} icon={sourceOf(r).icon} on={r.id === current} title={nameOf(r)} detail={`${infoOf(r.items, r.restSeconds)}\n${sourceOf(r).label}`} onPress={() => pick(r.id)} />)}
        </View>
      )}
      <SheetRow first icon="moon" on={current === null} title={day.today ? 'Rest today' : `Make ${WEEKDAYS[day.weekday]} a rest day`} onPress={() => pick(null)} />
      {ready.length > 0 && (
        <View>
          <T v="strong">Ready-made</T>
          <T v="small" tone="muted">Picking one also adds it to My routines.</T>
          {ready.map((r, i) => <SheetRow key={r.id} first={i === 0} icon="plus" title={r.title} detail={infoOf(r.items, r.restSeconds)} onPress={() => pick(useStore.getState().createRoutine(copyOf(r)))} />)}
        </View>
      )}
    </Sheet>
  );
}

/** Chooses the weekdays for a routine, and says which ones it would take over. */
export function RoutineDays({ routine, onSaved, label = 'Save days' }: { routine: Routine; onSaved?: () => void; label?: string }) {
  const profile = useStore((s) => s.profile)!;
  const routines = useStore((s) => s.routines);
  const saved = daysOf(profile, routine.id);
  const [picked, setPicked] = useState<number[] | null>(null);
  const days = picked ?? saved;
  const changed = days.join() !== saved.join();
  const replaced = days.flatMap((d) => {
    const other = routines.find((r) => r.id === profile.week?.days[d] && r.id !== routine.id && !r.deletedAt);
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

/** What you can do with a routine in your list. `added` is for one that was just copied in, so it goes straight to the days. */
export function UseRoutineSheet({ routine, added, onClose }: { routine: Routine | null; added?: boolean; onClose: () => void }) {
  const [last, setLast] = useState(routine);
  const [choosing, setChoosing] = useState(false);
  if (routine && routine !== last) {
    setLast(routine);
    setChoosing(false);
  }
  const profile = useStore((s) => s.profile)!;
  const routines = useStore((s) => s.routines);
  const active = useStore((s) => s.active);
  const workouts = useStore((s) => s.workouts);
  const now = useNow(60_000);
  const shown = routine ?? last;
  if (!shown) return null;
  const today = thisWeek({ profile, routines }, workouts, now).find((d) => d.today)!;
  const days = daysOf(profile, shown.id);
  const free = !active && !today.workout && today.routine?.id !== shown.id && shown.items.length > 0;
  return (
    <Sheet open={!!routine} onClose={onClose} title={added ? 'Added to My routines' : nameOf(shown)} detail={added ? `Put ${nameOf(shown)} in your week?` : `${infoOf(shown.items, shown.restSeconds)}${days.length ? `. Every ${dayNames(days)}` : ''}`}>
      {added || choosing ? (
        <>
          <RoutineDays routine={shown} label="Save" onSaved={onClose} />
          <Button kind="quiet" label={added ? 'Not now, just keep it in the list' : 'Cancel'} onPress={onClose} />
        </>
      ) : (
        <View>
          {free && (
            <SheetRow
              first
              icon="play"
              title={today.routine ? `Do it today instead of ${nameOf(today.routine)}` : 'Do it today'}
              detail="Just this once"
              onPress={() => {
                useStore.getState().changeDay(now, shown.id, false);
                onClose();
                router.navigate('/');
              }}
            />
          )}
          <SheetRow first={!free} icon="today" title="Put it in my week" detail="Pick the days it repeats on" onPress={() => setChoosing(true)} />
          <SheetRow icon="edit" title="See or edit its exercises" onPress={() => { onClose(); router.push({ pathname: '/routine/[id]', params: { id: shown.id } }); }} />
        </View>
      )}
    </Sheet>
  );
}

/** One exercise on a day: change how much, swap it or take it out, for that day or for good. */
export function DayItemSheet({ day, item, copy, onClose }: { day: WeekDay; item: PlanItem | null; copy: number; onClose: () => void }) {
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
  return (
    <Sheet open={!!item} onClose={onClose} title={ex.name} detail={dose(ex, shown.sets, shown.reps)}>
      <ScopePicker day={day} routine={day.routine} value={scope} onChange={setScope} />
      <Dose exercise={ex} value={{ ...shown, ...amount }} onChange={(c) => setAmount({ ...amount, ...c })} />
      {Object.keys(amount).length > 0 && <Button label="Save" onPress={() => change(amount)} />}
      <View>
        <SheetRow first icon="swap" title="Swap for another exercise" onPress={() => { onClose(); router.push({ pathname: '/add-exercise', params: { day: String(day.at), swap: shown.exerciseId, copy: String(copy), ...(every && { every: '1' }) } }); }} />
        <SheetRow icon="trash" title={every ? `Remove from ${nameOf(day.routine)}` : `Remove ${day.today ? 'for today' : `this ${WEEKDAYS[day.weekday]}`}`} onPress={() => change(null)} />
      </View>
    </Sheet>
  );
}

function ScopePicker({ day, routine, value, onChange }: { day: { today: boolean; weekday: number }; routine: Routine; value: Scope; onChange: (s: Scope) => void }) {
  return (
    <View style={{ gap: 6 }}>
      <Segmented label="For how long" options={[{ value: 'once', label: `Just ${dayName(day)}` }, { value: 'every', label: 'Every time' }]} value={value} onChange={onChange} />
      <T v="small" tone="muted">{value === 'every' ? `Changes ${nameOf(routine)} itself, for every time you do it.` : `${nameOf(routine)} stays the same next time.`}</T>
    </View>
  );
}

/** After picking an exercise to add to a day: how much of it, and for that day or for good. */
export function AddToDaySheet({ at, exerciseId, onClose, onAdded }: { at: number; exerciseId: string | null; onClose: () => void; onAdded: () => void }) {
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
  const today = day.at === new Date().setHours(0, 0, 0, 0);
  const value = { sets: startSets(ex), reps: targetReps(ex, profile.goal), ...amount };
  return (
    <Sheet open={!!exerciseId} onClose={onClose} title={`Add ${ex.name}`}>
      <Dose exercise={ex} value={value} onChange={(c) => setAmount({ ...amount, ...c })} />
      <ScopePicker day={{ today, weekday: day.weekday }} routine={day.routine} value={scope} onChange={setScope} />
      <Button icon="plus" label={scope === 'once' ? `Add to ${today ? 'today' : WEEKDAYS[day.weekday]}` : `Add to ${nameOf(day.routine)}`} onPress={() => { useStore.getState().editDay(at, scope === 'every', (items) => [...items, { exerciseId: ex.id, ...value }]); onAdded(); }} />
    </Sheet>
  );
}

/** From an exercise's page: puts it in one of your routines. */
export function AddToRoutineSheet({ exerciseId, open, onClose }: { exerciseId: string; open: boolean; onClose: () => void }) {
  const routines = useStore((s) => s.routines).filter((r) => !r.deletedAt);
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
    <Sheet open={open} onClose={close} title={to ? `Added to ${nameOf(to)}` : 'Add to a routine'} detail={to ? 'Open it to change the sets and reps or the order.' : name}>
      {to ? (
        <>
          <Button label={`Open ${nameOf(to)}`} onPress={() => see(to.id)} />
          <Button kind="quiet" label="Done" onPress={close} />
        </>
      ) : (
        <View>
          {routines.map((r, i) => <SheetRow key={r.id} first={i === 0} icon={sourceOf(r).icon} title={nameOf(r)} detail={r.items.some((x) => x.exerciseId === exerciseId) ? 'Already has this exercise' : infoOf(r.items, r.restSeconds)} onPress={() => (r.items.some((x) => x.exerciseId === exerciseId) ? see(r.id) : add(r.id))} />)}
          <SheetRow first={!routines.length} icon="plus" title="New routine" detail="Starts with this exercise" onPress={() => { const id = useStore.getState().createRoutine(); useStore.getState().addToRoutine(id, exerciseId); see(id); }} />
        </View>
      )}
    </Sheet>
  );
}
