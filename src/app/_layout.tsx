import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { SpaceGrotesk_600SemiBold } from '@expo-google-fonts/space-grotesk/600SemiBold';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';
import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { needsWelcome } from '@/lib/account';
import { useStore } from '@/lib/store';
import { useHealthSync } from '@/lib/health-sync';
import { useRestAlert } from '@/lib/rest-alert';
import { useAutoSync } from '@/lib/sync';
import { FONT, useTheme } from '@/lib/theme';
import { TRAINER_NAME } from '@/lib/trainer';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fonts, fontError] = useFonts({ Inter_400Regular, Inter_600SemiBold, SpaceGrotesk_600SemiBold, SpaceGrotesk_700Bold });
  const hydrated = useStore((s) => s.hydrated);
  const welcoming = useStore((s) => needsWelcome(s));
  const onboarded = useStore((s) => s.profile !== null);
  const t = useTheme();
  useAutoSync();
  useRestAlert();
  useHealthSync();

  const ready = hydrated && (fonts || !!fontError);
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  // Privacy and terms are always open, so the router needs telling which screen each person belongs on.
  const start = welcoming ? 'welcome' : onboarded ? '(tabs)' : 'onboarding';
  const nav = useMemo(() => ({ ...DarkTheme, colors: { ...DarkTheme.colors, primary: t.accent, background: t.bg, card: t.bg, text: t.text, border: t.line } }), [t]);
  if (!ready) return null;

  return (
    <ThemeProvider value={nav}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerTintColor: t.accent, headerTitleStyle: { fontFamily: FONT.displayMedium, color: t.text }, headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal', contentStyle: { backgroundColor: t.bg } }}>
        <Stack.Protected guard={start === 'welcome'} redirectTo={start}>
          <Stack.Screen name="welcome" options={{ headerShown: false, animation: 'fade' }} />
        </Stack.Protected>
        <Stack.Protected guard={start === 'onboarding'} redirectTo={start}>
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={start === '(tabs)'} redirectTo={start}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Home' }} />
          <Stack.Screen name="exercise/[id]" options={{ title: '' }} />
          <Stack.Screen name="history/index" options={{ title: 'All workouts' }} />
          <Stack.Screen name="history/[id]" options={{ title: 'Workout' }} />
          <Stack.Screen name="coach" options={{ title: 'Training notes' }} />
          <Stack.Screen name="trainer" options={{ title: TRAINER_NAME }} />
          <Stack.Screen name="plan" options={{ title: 'Plan your week' }} />
          <Stack.Screen name="new-routine" options={{ title: 'New workout' }} />
          <Stack.Screen name="routine/[id]" options={{ title: 'Routine' }} />
          <Stack.Screen name="ready/[id]" options={{ title: '' }} />
          <Stack.Screen name="shared" options={{ title: 'Shared routine' }} />
          <Stack.Screen name="custom-exercise" options={{ title: 'New exercise' }} />
          <Stack.Screen name="equipment" options={{ title: 'Your equipment' }} />
          <Stack.Screen name="goals" options={{ title: 'Goals and awards' }} />
          <Stack.Screen name="measures" options={{ title: 'Body measures' }} />
          <Stack.Screen name="week" options={{ title: 'Weekly summary' }} />
          <Stack.Screen name="account" options={{ title: 'Account and data' }} />
          <Stack.Screen name="premium" options={{ title: 'Premium', presentation: 'modal' }} />
          <Stack.Screen name="add-exercise" options={{ title: 'Add exercise', presentation: 'modal' }} />
        </Stack.Protected>
        {/* Open to everyone, because people read it before they sign in. */}
        <Stack.Screen name="legal" options={{ title: 'Privacy and terms' }} />
      </Stack>
    </ThemeProvider>
  );
}
