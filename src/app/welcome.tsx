import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SignInButton } from '@/components/sign-in-button';
import { Glow } from '@/components/glow';
import { HealthArt, ShieldArt } from '@/components/setup-art';
import { Lifter } from '@/components/lifter';
import { Button, Confirm, Field, IconButton, T } from '@/components/ui';
import { Enter, GrowScene, INTRO_MS, LiftingLogo, MusclesScene, SCENE, SCENE_MS, TimerScene } from '@/components/welcome-scenes';
import { answerBackup, quickSignIn, codeSignIn, eraseDevice, hasBackup, sendCode, signInRequired, turnOnHealth } from '@/lib/account';
import { healthAvailable } from '@/lib/health';
import { HEALTH_WAY_OUT } from '@/lib/health-sync';
import { useBack, useLayout, useReducedMotion } from '@/lib/hooks';
import { useTour } from '@/lib/practice';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { WrongAccountError } from '@/lib/sync';
import { useTheme } from '@/lib/theme';

type Step = 'intro' | 'hello' | 'email' | 'code' | 'check' | 'privacy' | 'health' | 'done';

/** Where to begin, including after the app was closed part of the way through. */
function firstStep(): Step {
  const s = useStore.getState();
  if (signInRequired ? !s.signedIn : !s.signedIn && !s.greeted) return s.accountId ? 'hello' : 'intro';
  return s.profile && s.backup === null ? 'privacy' : 'check';
}

/**
 * The first open: what the app does and sign-in, then the setup questions (in `onboarding`), then back here for privacy and
 * Apple Health. Someone with a backup is offered it straight after sign-in, so they never answer the questions twice.
 */
export default function Welcome() {
  const [step, setStep] = useState<Step>(firstStep);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [otherAccount, setOtherAccount] = useState(false);
  const [erasing, setErasing] = useState(false);
  const still = useReducedMotion();
  const signedIn = useStore((s) => s.signedIn);
  const t = useTheme();
  // Found a backup on the server, so the privacy step offers to bring it back.
  const [restoring, setRestoring] = useState(false);
  const [resent, setResent] = useState(false);

  const go = (next: Step) => {
    setProblem(null);
    setResent(false);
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
  const finish = () => {
    // New people are offered a practice workout on Today. Anyone with workouts already knows their way.
    if (!useStore.getState().workouts.length) useTour.setState({ at: 'offer' });
    useStore.setState({ greeted: true, welcomed: true });
  };
  // People who just answered the questions go straight to Today. People coming back get a hello first.
  const end = () => (useStore.getState().greeted ? finish() : go('done'));
  /** Moves to whatever is still unanswered. Each of these can also be reached by closing the app part of the way through. */
  const next = async () => {
    const s = useStore.getState();
    // Looking for a backup can take a few seconds, so it gets a page that says so.
    if (s.backup === null && !s.profile && step !== 'check') return go('check');
    if (s.backup === null && (s.profile || (await hasBackup()))) {
      setRestoring(!s.profile);
      go('privacy');
    } else if (!s.profile) useStore.setState({ greeted: true });
    else if (healthAvailable() && !s.health) go('health');
    else end();
  };
  const answer = (yes: boolean) => run(async () => {
    await answerBackup(yes);
    if (yes && restoring && !useStore.getState().profile) {
      // Going on would ask them everything again, as if the backup were gone.
      useStore.setState({ backup: null });
      throw new Error('Couldn’t bring your training back. Check your connection and try again. Your backup is safe.');
    }
    await next();
  });
  useBack(step === 'email' ? () => go('hello') : step === 'code' ? () => go('email') : null);
  const skip = () => void run(async () => { useStore.setState({ backup: false }); await next(); });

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
  useEffect(() => {
    if (step !== 'check') return;
    const id = setTimeout(() => void next(), 0);
    return () => clearTimeout(id);
    // Only when the step opens. `next` reads the store itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, overflow: 'hidden' }}>
      <Glow />
      {step === 'intro' && (
        <View style={styles.intro}>
          <LiftingLogo size={190} still={still} />
          <Enter still={still} delay={1500}><T v="title" header style={{ fontSize: 32, lineHeight: 40, textAlign: 'center' }}>Ready to square up?</T></Enter>
        </View>
      )}
      {step === 'check' && (
        <View style={styles.intro}>
          <LiftingLogo size={150} still={still} />
          {signedIn && <Enter still={still} delay={600}><T style={{ textAlign: 'center' }}>Looking for your backup</T></Enter>}
        </View>
      )}
      {step === 'hello' && (
        <Hello still={still}>
          {trouble}
          {supabase ? (
            <>
              {SignInButton && <SignInButton onPress={() => void run(async () => { if (await quickSignIn()) await next(); })} />}
              <Button kind={SignInButton ? 'quiet' : 'primary'} label={SignInButton ? 'Use email instead' : 'Continue with email'} disabled={busy} onPress={() => go('email')} />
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
          <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" autoCorrect={false} autoComplete="email" inputMode="email" autoFocus />
          <Button label={busy ? 'Sending' : 'Email me a code'} disabled={busy || !email.includes('@')} onPress={() => void run(async () => { await sendCode(email); setCode(''); go('code'); })} />
          {trouble}
        </Page>
      )}
      {step === 'code' && (
        <Page still={still} onBack={() => go('email')}>
          <Heading title="Check your email" text={`Enter the code we sent to ${email.trim()}. It can take a few minutes, and may land in your junk folder.`} />
          <T v="strong">Code</T>
          <Field label="Code" value={code} onChangeText={setCode} autoComplete="one-time-code" inputMode="numeric" autoFocus style={{ fontWeight: '600', fontSize: 22, letterSpacing: 6 }} />
          <Button label={busy ? 'Signing in' : 'Sign in'} disabled={busy || code.trim().length < 6} onPress={() => void run(async () => { await codeSignIn(email, code); await next(); })} />
          <Quiet label="Send a new code" disabled={busy} onPress={() => void run(async () => { setResent(false); await sendCode(email); setCode(''); setResent(true); })} />
          {resent && <View accessibilityLiveRegion="polite"><T v="small" style={{ textAlign: 'center' }}>New code sent. Only the newest one works.</T></View>}
          {trouble}
        </Page>
      )}
      {step === 'privacy' && (
        <Page
          still={still}
          footer={
            <>
              {trouble}
              <Button label={busy ? 'One moment' : restoring ? 'Bring it back' : 'Back up my training'} disabled={busy} onPress={() => void answer(true)} />
              <Quiet label={restoring ? 'Start fresh instead' : 'Keep it on this device only'} disabled={busy} onPress={() => void answer(false)} />
            </>
          }>
          <ShieldArt />
          <Heading center title={restoring ? 'Bring your training back?' : 'Back up your training?'} text={restoring ? 'This account has a backup. Your workouts, measurements and settings come back, and stay backed up.' : 'We’ll keep a copy of your workouts, measurements and settings in your account, ready for your next phone.'} />
          <T v="small" tone="muted" style={{ textAlign: 'center' }}>Your backup is stored in London, never sold, and deleted when you delete your account.{healthAvailable() && ' Anything read from Apple Health stays on this device.'} You can change this in your profile. <Legal label="Privacy Policy" /></T>
        </Page>
      )}
      {step === 'health' && (
        <Page
          still={still}
          footer={
            <>
              {trouble}
              <Button label="Connect Apple Health" disabled={busy} onPress={() => void run(async () => { if (!(await turnOnHealth())) throw new Error('Apple Health isn’t connected. Try again, or skip it and turn it on later in your profile.'); end(); })} />
              <Quiet label="Skip for now" disabled={busy} onPress={end} />
            </>
          }>
          <HealthArt />
          <Heading center title="Connect Apple Health" text="See your effort in every workout, keep your measures up to date, and get an easier session after a short night." />
          <T v="small" style={{ textAlign: 'center' }}>Your workouts are saved there too. Apple asks next, and you switch on only what you want.</T>
          <T v="small" tone="muted" style={{ textAlign: 'center' }}>{HEALTH_WAY_OUT}</T>
        </Page>
      )}
      {step === 'done' && (
        <Page still={still} middle footer={<Button label="Start training" onPress={finish} />}>
          <View style={{ alignItems: 'center', gap: 24 }}>
            <LiftingLogo size={170} still={still} />
            <Enter still={still} delay={1200}><Heading center title="Welcome back" text="Everything is ready where you left it." /></Enter>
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
            <T v="heading" style={{ fontSize: 18 }}>squareUpGym</T>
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

function Quiet({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => ({ minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed || disabled ? 0.6 : 1 })}>
      <T v="strong" tone="body">{label}</T>
    </Pressable>
  );
}

const Legal = ({ label }: { label: string }) => <Text accessibilityRole="link" onPress={() => router.push('/legal')} style={styles.link}>{label}</Text>;

function Terms() {
  return (
    <T v="small" tone="muted" style={{ textAlign: 'center' }}>
      {supabase && !signInRequired && 'An account is optional. It’s for backup, the AI and feedback. '}
      By continuing you agree to our <Legal label="Terms" /> and confirm you’ve read our <Legal label="Privacy Policy" />.
    </T>
  );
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
  link: { color: '#F4F5F7', textDecorationLine: 'underline' },
});
