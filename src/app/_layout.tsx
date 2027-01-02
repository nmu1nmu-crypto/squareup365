import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { ReplayPill } from '@/components/replay-pill';
import { SharedSheet } from '@/components/shared-sheet';
import { Tour } from '@/components/tour';
import { Tips } from '@/components/tips';
import { UndoBar } from '@/components/undo-bar';
import { placeFor } from '@/lib/account';
import { useAppShortcut } from '@/lib/app-shortcut';
import { useStore } from '@/lib/store';
import { useHealthSync } from '@/lib/health-sync';
import { useSaveAhead } from '@/lib/offline-media';
import { useRestAlert } from '@/lib/rest-alert';
import { useRestSpeaker } from '@/lib/rest-speaker';
import { useAutoSync } from '@/lib/sync';
import { TRAINER_NAME } from '@/lib/trainer';
import { useTheme } from '@/lib/theme';
import { useWatchLink } from '@/lib/watch';
import { TOUR_TITLE, WATCH_TOUR_TITLE } from '@/lib/tour';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const hydrated = useStore((s) => s.hydrated);
  const t = useTheme();
  useAutoSync();
  useRestAlert();
  useRestSpeaker();
  useHealthSync();
  useSaveAhead();
  useWatchLink();

  useEffect(() => {
    if (hydrated) void SplashScreen.hideAsync();
  }, [hydrated]);

  // Privacy and terms are always open, so the router needs telling which screen each person belongs on.
  const start = useStore((s) => placeFor(s));
  useAppShortcut(hydrated && start === '(tabs)');
  const nav = useMemo(() => ({ ...DarkTheme, colors: { ...DarkTheme.colors, primary: t.accent, background: t.bg, card: t.bg, text: t.text, border: t.line } }), [t]);
  if (!hydrated) return null;

  return (
    <ThemeProvider value={nav}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerTintColor: t.accent, headerTitleStyle: { fontWeight: '600', color: t.text }, headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal', contentStyle: { backgroundColor: t.bg } }}>
        <Stack.Protected guard={start === 'welcome'} redirectTo={start}>
          <Stack.Screen name="welcome" options={{ headerShown: false, animation: 'fade' }} />
        </Stack.Protected>
        <Stack.Protected guard={start === 'onboarding'} redirectTo={start}>
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={start === '(tabs)'} redirectTo={start}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Home' }} />
          <Stack.Screen name="exercise/[id]" options={{ title: '' }} />
          <Stack.Screen name="back-care" options={{ title: 'Back care' }} />
          <Stack.Screen name="stretch" options={{ title: 'Stretch & mobility' }} />
          <Stack.Screen name="workouts" options={{ title: 'All workouts' }} />
          <Stack.Screen name="history/[id]" options={{ title: 'Workout' }} />
          <Stack.Screen name="coach" options={{ title: `Ask ${TRAINER_NAME}` }} />
          <Stack.Screen name="ask-ai/index" options={{ title: 'My goal' }} />
          <Stack.Screen name="ask-ai/[id]" options={{ title: 'My goal' }} />
          <Stack.Screen name="trainer" options={{ title: '' }} />
          <Stack.Screen name="plan" options={{ title: 'Plan your week' }} />
          <Stack.Screen name="routine/[id]" options={{ title: 'Routine', headerShown: false }} />
          <Stack.Screen name="ready/index" options={{ title: 'Explore', headerShown: false }} />
          <Stack.Screen name="archived" options={{ title: 'Archived routines' }} />
          <Stack.Screen name="ready/[id]" options={{ title: '', headerShown: false }} />
          <Stack.Screen name="shared" options={{ title: 'Shared routine' }} />
          <Stack.Screen name="custom-exercise" options={{ title: 'New exercise' }} />
          <Stack.Screen name="equipment" options={{ title: 'Your equipment' }} />
          <Stack.Screen name="goals" options={{ title: 'Goals and awards' }} />
          <Stack.Screen name="measures" options={{ title: 'Body measures' }} />
          <Stack.Screen name="month" options={{ title: 'Monthly summary' }} />
          <Stack.Screen name="week" options={{ title: 'Weekly summary' }} />
          <Stack.Screen name="account" options={{ title: 'Account and data' }} />
          <Stack.Screen name="feedback/index" options={{ title: 'Send feedback' }} />
          <Stack.Screen name="feedback/sent" options={{ title: 'What you’ve sent' }} />
          <Stack.Screen name="feedback/all" options={{ title: 'Everyone’s feedback' }} />
          <Stack.Screen name="feedback/request" options={{ title: '' }} />
          <Stack.Screen name="tour" options={({ route }) => ({ title: (route.params as { on?: string } | undefined)?.on === 'watch' ? WATCH_TOUR_TITLE : TOUR_TITLE })} />
          <Stack.Screen name="premium" options={{ title: 'Premium', presentation: 'modal' }} />
          <Stack.Screen name="add-exercise" options={{ title: 'Add exercise', presentation: 'modal' }} />
        </Stack.Protected>
        {/* Open to everyone, because people read it before they sign in. */}
        <Stack.Screen name="legal" options={{ title: 'Privacy and terms' }} />
      </Stack>
      {start === '(tabs)' && <SharedSheet />}
      <UndoBar />
      {start === '(tabs)' && <Tour />}
      {start === '(tabs)' && <Tips />}
      <ReplayPill />
    </ThemeProvider>
  );
}
