import { router } from 'expo-router';
import { Button, Card, T } from './ui';

/** The advice that goes with every back care exercise. Have a physiotherapist check it before the public launch. */
export function BackCareAdvice() {
  return (
    <Card tinted>
      <T v="heading" header>Before you start</T>
      <T>Every back is different, and a move that helps one person can make another person’s pain worse. Check with your GP or a physiotherapist first, especially after an injury.</T>
      <T><T v="strong">Stop if it hurts.</T> Move slowly, keep breathing and stay in a range that feels comfortable.</T>
      <T><T v="strong">Get urgent medical help</T> if you have numbness around your groin or bottom, new trouble with your bladder or bowels, or weakness in your legs that is getting worse.</T>
      <T v="small" tone="muted">This is general information, not treatment, and it can’t promise recovery.</T>
    </Card>
  );
}

/** The short version, shown on the page of each back care exercise. */
export function BackCareNote() {
  return (
    <Card>
      <T v="strong">Using this for back care?</T>
      <T v="small">Check with your GP or a physiotherapist first, and stop if it hurts.</T>
      <Button kind="quiet" label="Read the full advice" onPress={() => router.push('/back-care')} style={{ minHeight: 46 }} />
    </Card>
  );
}
