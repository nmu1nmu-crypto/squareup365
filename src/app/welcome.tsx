import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppleButton } from '@/components/apple-button';
import { Glow } from '@/components/glow';
import { Icon, type IconName } from '@/components/icon';
import { Lifter } from '@/components/lifter';
import { Button, Confirm, Field, IconButton, T } from '@/components/ui';
import { Enter, Flow, GrowScene, INTRO_MS, LiftingLogo, MusclesScene, SCENE, SCENE_MS, TimerScene } from '@/components/welcome-scenes';
import { answerBackup, appleSignIn, codeSignIn, eraseDevice, sendCode, signInRequired, turnOnHealth } from '@/lib/account';
import { healthAvailable } from '@/lib/health';
import { HEALTH_WAY_OUT } from '@/lib/health-sync';
import { useLayout, useReducedMotion } from '@/lib/hooks';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { WrongAccountError } from '@/lib/sync';
import { useTheme } from '@/lib/theme';

type Step = 'intro' | 'hello' | 'email' | 'code' | 'privacy' | 'health' | 'done';

/** Where to begin, including after the app was closed part of the way through. */
function firstStep(): Step {
  const s = useStore.getState();
  if (!s.signedIn) return s.accountId ? 'hello' : 'intro';
  return s.backup === null ? 'privacy' : 'done';
}

/** The first open: what the app does, sign-in, privacy, Apple Health. Finishing it opens the app or the setup. */
export default function Welcome() {
  const [step, setStep] = useState<Step>(firstStep);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [otherAccount, setOtherAccount] = useState(false);
  const [erasing, setErasing] = useState(false);
  const still = useReducedMotion();
  const t = useTheme();
  const returning = useStore((s) => s.profile !== null);

  const go = (next: Step) => {
    setProblem(null);
    setStep(next);
  };
  const run = async (job: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    setOtherAccount(false);
    try {
      await job();
    } catch (e) {
      setOtherAccount(e instanceof WrongAccountError);
      setProblem(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };
  // Someone who has done the other steps before goes straight back into the app.
  const signedIn = () => go(useStore.getState().backup === null ? 'privacy' : 'done');
  const afterPrivacy = () => go(healthAvailable() && !useStore.getState().health ? 'health' : 'done');
  const answer = (yes: boolean) => run(async () => { await answerBackup(yes); afterPrivacy(); });
  const skip = () => { useStore.setState({ backup: false }); afterPrivacy(); };

  const trouble = problem && (
    <View accessibilityLiveRegion="polite" style={{ gap: 8 }}>
      <T v="small" tone="danger" style={{ textAlign: 'center' }}>{problem}</T>
      {otherAccount && <Button kind="danger" label="Erase the data on this device" onPress={() => setErasing(true)} />}
    </View>
  );

  useEffect(() => {
    if (step !== 'intro') return;
    const id = setTimeout(() => setStep('hello'), still ? 1200 : INTRO_MS);
    return () => clearTimeout(id);
  }, [step, still]);

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, overflow: 'hidden' }}>
      <Glow />
      {step === 'intro' && (
        <View style={styles.intro}>
          <LiftingLogo size={190} still={still} />
          <Enter still={still} delay={1500}><T v="title" header style={{ fontSize: 32, lineHeight: 40, textAlign: 'center' }}>Ready to square up?</T></Enter>
        </View>
      )}
      {step === 'hello' && (
        <Hello still={still}>
          {trouble}
          {supabase ? (
            <>
              {AppleButton && <AppleButton onPress={() => void run(async () => { if (await appleSignIn()) signedIn(); })} />}
              <Button kind={AppleButton ? 'quiet' : 'primary'} label={AppleButton ? 'Use email instead' : 'Continue with email'} disabled={busy} onPress={() => go('email')} />
              {!signInRequired && <Quiet label="Not now" disabled={busy} onPress={skip} />}
            </>
          ) : (
            <Button label="Get started" onPress={skip} />
          )}
          <Terms />
        </Hello>
      )}
      {step === 'email' && (
        <Page still={still} onBack={() => go('hello')}>
          <Heading title="What’s your email?" text="We’ll send you a sign-in code. There’s no password to remember." />
          <T v="strong">Email</T>
          <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" autoCorrect={false} autoComplete="email" inputMode="email" />
          <Button label={busy ? 'Sending' : 'Email me a code'} disabled={busy || !email.includes('@')} onPress={() => void run(async () => { await sendCode(email); setCode(''); go('code'); })} />
          {trouble}
        </Page>
      )}
      {step === 'code' && (
        <Page still={still} onBack={() => go('email')}>
          <Heading title="Check your email" text={`Enter the code we sent to ${email.trim()}.`} />
          <T v="strong">Code</T>
          <Field label="Code" value={code} onChangeText={setCode} autoComplete="one-time-code" inputMode="numeric" style={{ fontWeight: '600', fontSize: 22, letterSpacing: 6 }} />
          <Button label={busy ? 'Signing in' : 'Sign in'} disabled={busy || code.trim().length < 6} onPress={() => void run(async () => { await codeSignIn(email, code); signedIn(); })} />
          <Quiet label="Send a new code" disabled={busy} onPress={() => void run(() => sendCode(email))} />
          {trouble}
        </Page>
      )}
      {step === 'privacy' && (
        <Page
          still={still}
          footer={
            <>
              <Button label={busy ? 'One moment' : 'Agree and continue'} disabled={busy} onPress={() => void answer(true)} />
              <Quiet label="Keep my data on this device" disabled={busy} onPress={() => void answer(false)} />
            </>
          }>
          <Heading title="You decide what we keep" text="Agree, and we back up your workouts and any body measurements you add, so they’re there on your next phone." />
          <Point icon="lock" title="Private to you" text="Your backup is stored in London. We don’t sell it, and there are no adverts." />
          {healthAvailable() && <Point icon="heart" title="Health data stays here" text="Anything read from Apple Health never leaves this device." />}
          <Point icon="trash" title="Delete it any time" text="Deleting your account in your profile removes everything in it." />
          <Pressable accessibilityRole="link" onPress={() => router.push('/legal')} style={{ minHeight: 44, justifyContent: 'center' }}>
            <T style={styles.link}>Read the full Privacy Policy</T>
          </Pressable>
        </Page>
      )}
      {step === 'health' && (
        <Page
          still={still}
          footer={
            <>
              {trouble}
              <Button label="Connect Apple Health" disabled={busy} onPress={() => void run(async () => { if (!(await turnOnHealth())) throw new Error('Apple Health isn’t connected. Try again, or skip it and turn it on later in your profile.'); go('done'); })} />
              <Quiet label="Skip for now" disabled={busy} onPress={() => go('done')} />
            </>
          }>
          <View style={styles.health} aria-hidden>
            <View style={[styles.tile, { backgroundColor: '#064E3B' }]}><Lifter size={72} color="#6EE7B7" figure="#FFFFFF" /></View>
            <View style={{ gap: 10 }}>
              <Flow color={t.accent} still={still} />
              <Flow color={t.rest} back still={still} />
            </View>
            <View style={[styles.tile, { backgroundColor: t.card, borderWidth: 1, borderColor: t.muted }]}><T v="heading" style={{ textAlign: 'center', fontSize: 19, lineHeight: 22 }}>{'Apple\nHealth'}</T></View>
          </View>
          <Heading title="Connect Apple Health" text="Apple asks you next, and you switch on only what you want." />
          <Point icon="exercises" title="Your workouts go in" text="So do the weight, body fat and waist you enter." />
          <Point icon="ruler" title="Your measures come back" text="Weight, body fat, waist and height show up in your body measures." />
          <Point icon="heart" title="Your effort and rest count" text="See heart rate and calories for each workout, and get an easier session after a short night." />
          <T v="small" tone="muted">{HEALTH_WAY_OUT}</T>
        </Page>
      )}
      {step === 'done' && (
        <Page still={still} middle footer={<Button label={returning ? 'Start training' : 'Set up my plan'} onPress={() => useStore.setState({ welcomed: true })} />}>
          <View style={{ alignItems: 'center', gap: 24 }}>
            <LiftingLogo size={170} still={still} />
            <Enter still={still} delay={1200}>
              <Heading center title={returning ? 'Welcome back' : 'You’re in'} text={returning ? 'Everything is ready where you left it.' : 'Three short steps and your plan is ready.'} />
            </Enter>
          </View>
        </Page>
      )}
      <Confirm open={erasing} onClose={() => setErasing(false)} onConfirm={() => { setOtherAccount(false); void eraseDevice(); go('hello'); }} title="Erase everything here?" message="Workouts, routines, measurements and settings are deleted from this device. Anything backed up to an account stays there." action="Erase" />
    </View>
  );
}

const SLIDES = [
  { Scene: MusclesScene, title: 'See muscles light up', text: 'Every exercise has a demo and a map of the muscles it works.' },
  { Scene: TimerScene, title: 'Rest, then go', text: 'The timer counts your rest and tells you when to lift.' },
  { Scene: GrowScene, title: 'Watch it add up', text: 'Every session is saved, so you can see your training grow.' },
];

/** The moving introduction, with the sign-in buttons always in reach. */
function Hello({ children, still }: { children: ReactNode; still: boolean }) {
  const t = useTheme();
  const { two } = useLayout();
  const [at, setAt] = useState({ slide: 0, round: 0 });
  // Moves on by itself until someone picks a slide, and never under a screen reader or with Reduce Motion on.
  const [picked, setPicked] = useState(false);
  const [reader, setReader] = useState(false);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  useEffect(() => {
    // Browsers can't tell, and always answer yes.
    if (Platform.OS === 'web') return;
    void AccessibilityInfo.isScreenReaderEnabled().then(setReader);
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', setReader);
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (still || reader) return;
    const id = setTimeout(() => setAt((a) => ({ slide: picked ? a.slide : (a.slide + 1) % SLIDES.length, round: a.round + 1 })), SCENE_MS);
    return () => clearTimeout(id);
  }, [at, picked, still, reader]);

  const show = (slide: (now: number) => number) => {
    setPicked(true);
    setAt((a) => ({ slide: (slide(a.slide) + SLIDES.length) % SLIDES.length, round: a.round + 1 }));
  };
  const [swipe] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderRelease: (_, g) => Math.abs(g.dx) > 40 && show((now) => now + (g.dx < 0 ? 1 : -1)),
    }),
  );
  const { Scene, title, text } = SLIDES[at.slide];
  const scale = Math.min(room.width, room.height) / SCENE;

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={[styles.hello, two && styles.side]} alwaysBounceVertical={false}>
        <View style={{ flex: 1, minHeight: two ? undefined : 200, alignSelf: 'stretch' }} {...swipe.panHandlers}>
          <View style={styles.brand}>
            <Lifter size={32} />
            <T v="heading" style={{ fontSize: 18 }}>SquareUpGym</T>
          </View>
          <View style={styles.stage} onLayout={(e) => setRoom(e.nativeEvent.layout)}>
            {scale > 0 && (
              <View style={{ position: 'absolute', transform: [{ scale }] }}>
                <Enter key={at.round} from="right" still={still}><Scene still={still} /></Enter>
              </View>
            )}
          </View>
        </View>
        <View style={[styles.panel, two && { flex: 1, maxWidth: 420, justifyContent: 'center' }]}>
          <View style={styles.dots}>
            {SLIDES.map((s, i) => (
              <Pressable key={s.title} accessibilityRole="button" accessibilityLabel={`Show ${s.title}`} accessibilityState={{ selected: i === at.slide }} onPress={() => show(() => i)} hitSlop={{ top: 6, bottom: 6 }} style={styles.dot}>
                <View style={{ width: i === at.slide ? 24 : 8, height: 8, borderRadius: 3, backgroundColor: i === at.slide ? t.accent : '#5A616C' }} />
              </Pressable>
            ))}
          </View>
          <Enter key={at.slide} from="right" still={still}>
            <View style={{ gap: 6, minHeight: 86 }}>
              <T v="title" header style={{ fontSize: 27, lineHeight: 33, textAlign: 'center' }}>{title}</T>
              <T style={{ textAlign: 'center' }}>{text}</T>
            </View>
          </Enter>
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/** A plain step: words at the top, buttons at the bottom. */
function Page({ children, footer, onBack, middle, still }: { children: ReactNode; footer?: ReactNode; onBack?: () => void; middle?: boolean; still: boolean }) {
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets alwaysBounceVertical={false} contentContainerStyle={[styles.page, middle && { justifyContent: 'center' }]}>
        <Enter from="right" still={still}>
          <View style={{ gap: 18 }}>
            {onBack && <IconButton icon="back" label="Back" onPress={onBack} />}
            {children}
          </View>
        </Enter>
      </ScrollView>
      {footer && <View style={styles.footer}>{footer}</View>}
    </SafeAreaView>
  );
}

function Heading({ title, text, center }: { title: string; text: string; center?: boolean }) {
  const align = center && ({ textAlign: 'center' } as const);
  return (
    <View style={{ gap: 8 }}>
      <T v="title" header style={align}>{title}</T>
      <T style={[{ fontSize: 16, lineHeight: 23 }, align]}>{text}</T>
    </View>
  );
}

function Point({ icon, title, text }: { icon: IconName; title: string; text: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 14 }}>
      <View style={[styles.icon, { backgroundColor: t.tint }]}><Icon name={icon} size={22} color={t.ink} /></View>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="strong" style={{ fontSize: 16 }}>{title}</T>
        <T>{text}</T>
      </View>
    </View>
  );
}

function Quiet({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => ({ minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed || disabled ? 0.6 : 1 })}>
      <T v="strong" tone="body">{label}</T>
    </Pressable>
  );
}

function Terms() {
  const open = () => router.push('/legal');
  const link = (label: string) => <Text accessibilityRole="link" onPress={open} style={styles.link}>{label}</Text>;
  return <T v="small" tone="muted" style={{ textAlign: 'center' }}>By continuing you agree to our {link('Terms')} and confirm you’ve read our {link('Privacy Policy')}.</T>;
}

const styles = StyleSheet.create({
  intro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 26, padding: 20 },
  hello: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 12 },
  side: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 28, paddingHorizontal: 28 },
  brand: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  stage: { flex: 1, minHeight: 160, alignItems: 'center', justifyContent: 'center' },
  panel: { gap: 10 },
  dots: { flexDirection: 'row', justifyContent: 'center' },
  dot: { width: 44, height: 32, alignItems: 'center', justifyContent: 'center' },
  page: { flexGrow: 1, width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 24, paddingVertical: 24 },
  footer: { width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 8, paddingBottom: 12, gap: 6 },
  health: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 28 },
  tile: { width: 92, height: 92, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  link: { color: '#F4F5F7', textDecorationLine: 'underline' },
});
