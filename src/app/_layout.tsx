import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { SpaceGrotesk_600SemiBold } from '@expo-google-fonts/space-grotesk/600SemiBold';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';
import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { useStore } from '@/lib/store';
import { useAutoSync } from '@/lib/sync';
import { FONT, useTheme } from '@/lib/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fonts, fontError] = useFonts({ Inter_400Regular, Inter_600SemiBold, SpaceGrotesk_600SemiBold, SpaceGrotesk_700Bold });
  const hydrated = useStore((s) => s.hydrated);
  const onboarded = useStore((s) => s.profile !== null);
  const t = useTheme();
  useAutoSync();

  const ready = hydrated && (fonts || !!fontError);
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  const nav = useMemo(() => ({ ...DarkTheme, colors: { ...DarkTheme.colors, primary: t.accent, background: t.bg, card: t.bg, text: t.text, border: t.line } }), [t]);
  if (!ready) return null;

  return (
    <ThemeProvider value={nav}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerTintColor: t.accent, headerTitleStyle: { fontFamily: FONT.displayMedium, color: t.text }, headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal', contentStyle: { backgroundColor: t.bg } }}>
        <Stack.Protected guard={!onboarded}>
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={onboarded}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Home' }} />
          <Stack.Screen name="exercise/[id]" options={{ title: '' }} />
          <Stack.Screen name="history/index" options={{ title: 'All workouts' }} />
          <Stack.Screen name="history/[id]" options={{ title: 'Workout' }} />
          <Stack.Screen name="coach" options={{ title: 'Coach' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="premium" options={{ title: 'Premium', presentation: 'modal' }} />
          <Stack.Screen name="add-exercise" options={{ title: 'Add exercise', presentation: 'modal' }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
