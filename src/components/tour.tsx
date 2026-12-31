import { router, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { freshPlan, nextStep, readyToStart, startTour, stopTour, useTour, wrapUp } from '@/lib/practice';
import { useStore } from '@/lib/store';
import { TOUR_STEPS } from '@/lib/tour-steps';
import { Sheet } from './sheet';
import { TourLayer } from './tour-layer';
import { Button } from './ui';

/** How long the welcome gets to fade out before the tour is offered. */
const SETTLES_IN = 900;
/** How long a page may take to open before the tour takes it that the person went somewhere else. */
const PAGE_TAKES = 1500;

/** The practice tour, over whatever page is open. */
export function Tour() {
  const at = useTour((s) => s.at);
  const path = usePathname();
  const [settled, setSettled] = useState(false);
  const step = typeof at === 'number' ? TOUR_STEPS[at] : null;

  useEffect(() => {
    if (at !== 'offer' || path !== '/') return;
    const id = setTimeout(() => setSettled(true), SETTLES_IN);
    return () => clearTimeout(id);
  }, [at, path]);

  // Each step has its page. The tour opens it, except where the step is to tap the menu.
  const sentFor = useRef<number | null>(null);
  useEffect(() => {
    if (!step || typeof at !== 'number') {
      sentFor.current = null;
      return;
    }
    if (path === step.path) {
      sentFor.current = at;
      return;
    }
    if (path === step.leads) return nextStep();
    if (sentFor.current !== at) {
      sentFor.current = at;
      router.navigate(step.path);
    }
    const id = setTimeout(stopTour, PAGE_TAKES);
    return () => clearTimeout(id);
  }, [at, path, step]);

  return (
    <>
      {step && !step.sheet && <TourLayer key={at} />}
      <Sheet open={at === 'offer' && settled} onClose={stopTour} title="Try a practice workout?" detail="Start your first session, do one pretend set, then see where everything is. It takes about two minutes and nothing is saved.">
        <Button label="Show me" onPress={startTour} style={styles.round} />
        <Button kind="quiet" label="Not now" onPress={stopTour} style={styles.round} />
      </Sheet>
      <Sheet open={at === 'half'} onClose={wrapUp} title="That’s how a workout goes" detail={`Your practice set has been cleared, so ${freshPlan() ? 'your plan still starts at session 1' : 'your own workouts are just as they were'}. Next, a quick look at the rest of the app.`}>
        <Button label="Look around" onPress={nextStep} style={styles.round} />
        <Button kind="quiet" label="I’m ready to train" onPress={wrapUp} style={styles.round} />
      </Sheet>
      <Goodbye open={at === 'end'} />
    </>
  );
}

const AGAIN = 'To do this tour again, go to Profile and look under Guided tours.';

function Goodbye({ open }: { open: boolean }) {
  const ready = readyToStart();
  const start = () => {
    stopTour();
    router.navigate('/');
    useStore.getState().startRoutine(ready!.id);
  };
  return (
    <Sheet open={open} onClose={stopTour} title="You’re ready" detail={ready ? `${ready.name} is waiting whenever you are. ${AGAIN}` : AGAIN}>
      {ready && <Button label={`Start ${ready.name}`} onPress={start} style={styles.round} />}
      <Button kind={ready ? 'quiet' : 'primary'} label={ready ? 'Not yet' : 'Done'} onPress={stopTour} style={styles.round} />
    </Sheet>
  );
}

const styles = StyleSheet.create({ round: { borderRadius: 26 } });
