import { View } from 'react-native';
import { MOVEMENTS } from '@/lib/movements';
import { useStore } from '@/lib/store';
import { Picks, T } from './ui';

/** Takes the place of a medical history: people say what they don't want, and never why. */
export function LeaveOut() {
  const chosen = useStore((s) => s.profile?.leaveOut) ?? [];
  return (
    <View style={{ gap: 10 }}>
      <T v="small">New plans, workouts we build and AI checks won’t include these. You don’t need to say why.</T>
      <Picks label="Movements to leave out" options={[...MOVEMENTS]} chosen={chosen} onToggle={(m) => useStore.getState().updateProfile({ leaveOut: chosen.includes(m) ? chosen.filter((x) => x !== m) : [...chosen, m] })} />
      <T v="small" tone="muted">This isn’t medical advice. If you have pain, an injury or a health condition, ask a doctor or physiotherapist what to avoid.</T>
    </View>
  );
}
