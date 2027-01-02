import { Image } from 'expo-image';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo, Platform, View } from 'react-native';
import { Bar, Button, Columns, Row, Screen, T } from '@/components/ui';
import { useLayout } from '@/lib/hooks';
import { useTheme } from '@/lib/theme';

/** `tab` pages are already open underneath, so the tour closes to show them. The rest open on top of it. */
type Stop = { title: string; text: string; picture: number; open?: { label: string; href: Href; tab?: boolean } };

const PHONE: Stop[] = [
  {
    title: 'Start from Today',
    text: `Today shows the workout planned for you. Tap Start workout, or the three dots to start a different one.${Platform.OS === 'ios' ? ' You can also hold the app’s icon on your Home Screen to start.' : ''}`,
    picture: require('../../assets/tour/today.webp'),
    open: { label: 'Open Today', href: '/', tab: true },
  },
  {
    title: 'Plan by day or by session',
    text: 'Tap the list button at the top of Today to see your whole week. No fixed days? Pick Next session there, and do each workout when it suits you.',
    picture: require('../../assets/tour/sessions.webp'),
    open: { label: 'Open Today', href: '/', tab: true },
  },
  {
    title: 'Log each set',
    text: 'Tap Start set, lift, then tap Finish set. Your rest is timed, then the next set starts by itself. Tap the video to see how to do the exercise. Rather not count sets? Tap the three dots at the top and pick Just train.',
    picture: require('../../assets/tour/workout.webp'),
  },
  {
    title: 'Build your routines',
    text: 'Tap the plus to make one. Swipe a routine left to archive or delete it, or tap its three dots for more.',
    picture: require('../../assets/tour/routines.webp'),
    open: { label: 'Open Routines', href: '/routines', tab: true },
  },
  {
    title: 'Set your goal',
    text: 'Tap My goal on Routines to pick one and find a routine that fits it. Come back any time to check whether your routines still suit it.',
    picture: require('../../assets/tour/goal.webp'),
    open: { label: 'Open My goal', href: '/ask-ai' },
  },
  {
    title: 'Or pick a ready-made one',
    text: 'Tap Explore routines on Routines. Swipe through them, and tap the name at the top to switch between warm-ups, full body, HIIT and more.',
    picture: require('../../assets/tour/explore.webp'),
    open: { label: 'Open Explore', href: '/ready' },
  },
  {
    title: 'Build a workout',
    text: 'Tap the plus on Routines, then Build a workout. Describe what you fancy or tap the muscles, and you get a workout that fits your time, energy and equipment.',
    picture: require('../../assets/tour/build.webp'),
    open: { label: 'Build a workout', href: '/trainer' },
  },
  {
    title: 'Learn any exercise',
    text: 'Search, or pick a muscle from the row of buttons. Each exercise has a video and tips on doing it well.',
    picture: require('../../assets/tour/exercises.webp'),
    open: { label: 'Open Exercises', href: '/exercises', tab: true },
  },
  {
    title: 'See how you’re doing',
    text: 'History keeps every workout you finish. Tap a coloured day on the calendar to look back at it.',
    picture: require('../../assets/tour/history.webp'),
    open: { label: 'Open History', href: '/history', tab: true },
  },
];

const WATCH: Stop[] = [
  {
    title: 'Start on your watch',
    text: 'Open squareUpGym on your watch and tap Start. Your next workout is at the top, with your other routines below. Not on your watch yet? Install it from the Watch app on your iPhone.',
    picture: require('../../assets/tour/watch-start.webp'),
  },
  {
    title: 'Log each set',
    text: 'Lift, then tap Done. If you lifted something different, tap the weight or the reps first to change it.',
    picture: require('../../assets/tour/watch-set.webp'),
  },
  {
    title: 'Rest',
    text: 'Your watch taps your wrist when the rest is over and shows the next set. Tap Skip to go sooner, or the arrow at the top to take back the set you just logged.',
    picture: require('../../assets/tour/watch-rest.webp'),
  },
  {
    title: 'See every exercise',
    text: 'Swipe left to see every exercise, and tap one to do it now.',
    picture: require('../../assets/tour/watch-list.webp'),
  },
  {
    title: 'Pause',
    text: 'Tap the pause button in the top corner. Or swipe right for your time, heart rate and calories, with Pause and End below.',
    picture: require('../../assets/tour/watch-body.webp'),
  },
  {
    title: 'Finish or quit',
    text: 'After your last set the workout ends by itself. To stop sooner, swipe right and tap End. Save workout keeps the sets you did, and Discard quits without saving.',
    picture: require('../../assets/tour/watch-end.webp'),
  },
  {
    title: 'Hands full?',
    text: 'If your watch has Double Tap, tap your thumb and finger together twice to press the big button. On an Apple Watch Ultra the Action button can do the same: in the watch’s Settings tap Action Button, choose Workout, then squareUpGym.',
    picture: require('../../assets/tour/watch-picture.webp'),
  },
  {
    title: 'It’s all on your phone too',
    text: 'While you train, Today on your iPhone shows your sets. Tap Use the phone instead to carry on there. Workouts you save on the watch go into your History.',
    picture: require('../../assets/tour/watch-saved.webp'),
    open: { label: 'Open History', href: '/history', tab: true },
  },
];

/** The width of each picture against its height: a page of the phone, or a whole watch screen. */
const SHAPE = { phone: 390 / 520, watch: 422 / 514 };

/** Walks through the app one page at a time, with a picture of each. `/tour?on=watch` is the Apple Watch guide. */
export default function Tour() {
  const t = useTheme();
  const { two, width, height } = useLayout();
  const watch = useLocalSearchParams<{ on?: 'watch' }>().on === 'watch';
  const stops = watch ? WATCH : PHONE;
  const shape = watch ? SHAPE.watch : SHAPE.phone;
  const [at, setAt] = useState(0);
  const { title, text, picture, open } = stops[at];
  const last = at === stops.length - 1;
  const go = (to: number) => {
    setAt(to);
    AccessibilityInfo.announceForAccessibility(`${stops[to].title}. ${stops[to].text}`);
  };
  // In two columns it also has to fit the width of one.
  const tall = Math.min(520, Math.max(240, height * (two ? 0.62 : 0.44)), two ? (width - 80) / 2 / shape : Infinity) * (watch ? 0.75 : 1);

  return (
    <Screen
      footer={
        <Row>
          {at > 0 && <Button kind="quiet" label="Back" onPress={() => go(at - 1)} style={{ flex: 1 }} />}
          <Button label={last ? 'Done' : 'Next'} onPress={() => (last ? router.back() : go(at + 1))} style={{ flex: 1 }} />
        </Row>
      }>
      <View style={{ gap: 8 }}>
        <T v="small" tone="muted">{at + 1} of {stops.length}</T>
        <Bar fraction={(at + 1) / stops.length} height={4} />
      </View>
      <Columns>
        <Image source={picture} contentFit="cover" accessible={false} style={{ height: tall, aspectRatio: shape, alignSelf: 'center', borderRadius: watch ? tall * 0.2 : 24, borderWidth: 1, borderColor: t.line }} />
        <View style={{ gap: 10 }}>
          <T v="title" header>{title}</T>
          <T>{text}</T>
          {open && <Button kind="quiet" label={open.label} onPress={() => (open.tab ? router.dismissTo(open.href) : router.push(open.href))} style={{ alignSelf: 'flex-start', marginTop: 6 }} />}
        </View>
      </Columns>
    </Screen>
  );
}
