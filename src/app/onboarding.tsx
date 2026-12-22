import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { EquipmentPicker } from '@/components/equipment-picker';
import { Button, Columns, Row, Screen, Segmented, T, Bar } from '@/components/ui';
import type { Place } from '@/data/exercises';
import { mediaFor } from '@/data/media';
import { DAYS, EXPERIENCE, GOALS, PLACES, THEME_OPTIONS, UNITS } from '@/lib/options';
import { useLayout } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import type { Body, Experience, Goal, Profile, Unit } from '@/lib/types';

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
  const [experience, setExperience] = useState<Experience>('some');
  const [kit, setKit] = useState<Pick<Profile, 'equipment' | 'dumbbells'>>({});
  const [unit, setUnit] = useState<Unit>('kg');

  return (
    <Screen
      tab
      footer={
        <Row>
          {step > 0 && <Button kind="quiet" label="Back" onPress={() => setStep(step - 1)} style={{ flex: 1 }} />}
          {step === 0 ? (
            <Button label={body ? 'Continue' : 'Pick a body to continue'} disabled={!body} onPress={() => setStep(1)} style={{ flex: 1 }} />
          ) : step === 1 ? (
            <Button label="Continue" onPress={() => setStep(2)} style={{ flex: 2 }} />
          ) : (
            <Button label="Build my plan" onPress={() => completeOnboarding({ body: body!, goal, daysPerWeek: days, place, unit, theme, experience, ...kit })} style={{ flex: 2 }} />
          )}
        </Row>
      }>
      <Bar fraction={(step + 1) / 3} height={6} />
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
      ) : step === 1 ? (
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
              <T v="strong">How much have you lifted before?</T>
              <Segmented label="Experience" options={EXPERIENCE} value={experience} onChange={setExperience} />
              <T v="strong">How many days a week?</T>
              <Segmented label="Days a week" options={DAYS} value={days} onChange={setDays} />
              <T v="small" tone="muted">Talk to a doctor before starting if you have an injury or health condition.</T>
            </>
          </Columns>
        </>
      ) : (
        <>
          <T v="title" header>What do you have to train with?</T>
          <T>Your plan only uses what’s here. You can set up each place later in Settings.</T>
          <Columns>
            <>
              <T v="strong">Where do you train most?</T>
              <Segmented label="Where you train" options={PLACES} value={place} onChange={setPlace} />
              <T v="strong">Weights in</T>
              <Segmented label="Weight unit" options={UNITS} value={unit} onChange={setUnit} />
            </>
            <EquipmentPicker key={`${place}/${unit}`} place={place} unit={unit} value={kit} onChange={setKit} />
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
