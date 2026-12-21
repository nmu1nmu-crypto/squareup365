import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Columns, Row, Screen, Segmented, T, Bar } from '@/components/ui';
import type { Place } from '@/data/exercises';
import { mediaFor } from '@/data/media';
import { DAYS, GOALS, PLACES, THEME_OPTIONS, UNITS } from '@/lib/options';
import { useLayout } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import type { Body, Goal, Profile, Unit } from '@/lib/types';

export default function Onboarding() {
  const t = useTheme();
  const { height } = useLayout();
  const { completeOnboarding, setDraftTheme } = useStore.getState();
  const theme = useStore((s) => s.draftTheme);
  const [step, setStep] = useState(0);
  const [body, setBody] = useState<Body | null>(null);
  const [goal, setGoal] = useState<Goal>('muscle');
  const [days, setDays] = useState<Profile['daysPerWeek']>(3);
  const [place, setPlace] = useState<Place>('gym');
  const [unit, setUnit] = useState<Unit>('kg');

  return (
    <Screen
      tab
      footer={
        <Row>
          {step > 0 && <Button kind="quiet" label="Back" onPress={() => setStep(0)} style={{ flex: 1 }} />}
          {step === 0 ? (
            <Button label={body ? 'Continue' : 'Pick a body to continue'} disabled={!body} onPress={() => setStep(1)} style={{ flex: 1 }} />
          ) : (
            <Button label="Build my plan" onPress={() => completeOnboarding({ body: body!, goal, daysPerWeek: days, place, unit, theme })} style={{ flex: 2 }} />
          )}
        </Row>
      }>
      <Bar fraction={(step + 1) / 2} height={6} />
      {step === 0 ? (
        <>
          <T v="title" header>Which body should your demos show?</T>
          <T>Every exercise clip and muscle map will use it. You can change it in settings.</T>
          <View accessibilityRole="radiogroup" accessibilityLabel="Body" style={{ flexDirection: 'row', gap: 14 }}>
            {(['male', 'female'] as const).map((b) => (
              <Pressable key={b} accessibilityRole="radio" aria-checked={body === b} accessibilityState={{ checked: body === b }} onPress={() => setBody(b)} style={[styles.body, { borderColor: body === b ? t.accent : t.line, backgroundColor: '#000' }]}>
                <Image source={mediaFor('incline-press', b, theme).map} contentFit="contain" style={[styles.figure, { height: height < 720 ? 190 : 300 }]} accessible={false} />
                <View style={[styles.bodyLabel, { backgroundColor: body === b ? t.accent : t.card }]}>
                  <T v="strong" tone={body === b ? 'onAccent' : 'text'}>{b === 'male' ? 'Male' : 'Female'}</T>
                </View>
              </Pressable>
            ))}
          </View>
          <T v="strong">Colour theme</T>
          <Segmented label="Colour theme" options={THEME_OPTIONS} value={theme} onChange={setDraftTheme} />
        </>
      ) : (
        <>
          <T v="title" header>Set up your plan</T>
          <Columns>
            <>
              <T v="strong">What do you want most?</T>
              <View accessibilityRole="radiogroup" accessibilityLabel="Goal" style={{ gap: 10 }}>
                {GOALS.map((g) => (
                  <Pressable key={g.value} accessibilityRole="radio" aria-checked={goal === g.value} accessibilityState={{ checked: goal === g.value }} onPress={() => setGoal(g.value)} style={[styles.goal, { backgroundColor: goal === g.value ? t.tint : t.card, borderColor: goal === g.value ? t.accent : t.line }]}>
                    <T v="strong">{g.label}</T>
                    <T v="small" tone="muted">{g.detail}</T>
                  </Pressable>
                ))}
              </View>
            </>
            <>
              <T v="strong">Where do you train?</T>
              <Segmented label="Where you train" options={PLACES} value={place} onChange={setPlace} />
              <T v="strong">How many days a week?</T>
              <Segmented label="Days a week" options={DAYS} value={days} onChange={setDays} />
              <T v="strong">Weights in</T>
              <Segmented label="Weight unit" options={UNITS} value={unit} onChange={setUnit} />
              <T v="small" tone="muted">Talk to a doctor before starting if you have an injury or health condition.</T>
            </>
          </Columns>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, borderWidth: 2, borderRadius: 24, overflow: 'hidden' },
  figure: { width: '100%', marginTop: 14 },
  bodyLabel: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  goal: { borderWidth: 1.5, borderRadius: 18, padding: 16, gap: 2 },
});
