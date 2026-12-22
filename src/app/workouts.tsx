import { WorkoutRow } from '@/components/workout-row';
import { Card, Screen, T } from '@/components/ui';
import { useStore } from '@/lib/store';
import { finished } from '@/lib/training';

export default function Workouts() {
  const list = finished(useStore((s) => s.workouts));
  return (
    <Screen>
      {!list.length && <T>Finished workouts will show up here.</T>}
      {list.length > 0 && <Card style={{ gap: 4 }}>{list.map((w) => <WorkoutRow key={w.id} workout={w} />)}</Card>}
    </Screen>
  );
}
