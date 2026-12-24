import { Card, Columns, Screen, T } from '@/components/ui';

/** Plain-language terms and privacy. Have a lawyer check them, and add a contact address, before the public launch. */
const PRIVACY: [string, string][] = [
  ['On your device', 'Your workouts, routines, body measurements and settings are saved on this device, and work without internet. Exercise clips and muscle maps are downloaded from our server and kept on this device.'],
  ['Your account', 'You sign in with your Apple Account or an email code. We store your email address, or the private one Apple makes if you hide yours. Our server is hosted by Supabase in London.'],
  ['Backup', 'If you agree to backup, we also store a copy of your workouts, routines, own exercises, measurements and settings, so you can use them on another device. Only you can read your records through the app. You can turn backup off under Manage data in your profile. That stops new copies. The copy already made stays until you delete your account.'],
  ['Apple Health', 'This is off until you turn it on. You choose each item on Apple’s own screen. The app saves your finished workouts, how hard you said they felt, and the weight, body fat and waist you enter. It reads your weight, body fat, waist and height for your body measures, your heart rate, active calories, and runs and walks with their distance for workout summaries, and your sleep and resting heart rate to suggest easier days. Everything read from Apple Health stays on this device. We never upload it, back it up, send it to the AI chat, sell it or use it for advertising.'],
  ['Notifications', 'The rest timer uses notifications made on your device. Nothing is sent to us.'],
  ['Feedback and requests', 'When you send feedback or ask for an exercise or equipment, we store what you write and the date, linked to your account so we can show you what happened to it. For feedback about the app we also store your app version and phone model. The page we read it on doesn’t show your name or email. Please don’t put personal details in it. It’s deleted when you delete your account.'],
  ['AI chat', 'If AI chat is available and you agree to use it, your goal, experience, training time, equipment, plan, recent sets and messages are sent to Anthropic to write the answer, or to a GLM model through OpenRouter when Claude isn’t available. We only use OpenRouter providers that say they don’t collect the data. Your name, your email and anything read from Apple Health are not included.'],
  ['What we don’t do', 'There are no adverts and no tracking, and we don’t sell your data.'],
  ['Deleting your data', 'Delete your account under Account in your profile to remove your account and everything in it from our server and this device. Erase data on this device removes the copy kept here.'],
];
const TERMS: [string, string][] = [
  ['Training safely', 'The app gives general fitness information. It isn’t medical advice. Talk to a doctor before you start if you are pregnant, injured or have a health condition, and stop if something hurts.'],
  ['Suggestions', 'Weights, plans and sessions are suggestions based on what you log. You decide what is safe for you to lift.'],
  ['Using the app', 'You can use the app for your own training. Don’t try to break it, copy it or get at other people’s data.'],
  ['Routines you share', 'A shared routine includes its name, its exercises, and the notes on any exercises you made. Check it before you send it.'],
  ['Changes', 'We may change the app or these terms. If a change matters to you, we’ll tell you in the app.'],
];

export default function Legal() {
  const block = (title: string, list: [string, string][]) => (
    <Card>
      <T v="heading" header>{title}</T>
      {list.map(([name, text]) => (
        <T key={name}><T v="strong">{name}. </T>{text}</T>
      ))}
    </Card>
  );
  return (
    <Screen>
      <Columns>
        {block('Privacy', PRIVACY)}
        {block('Terms', TERMS)}
      </Columns>
      <T v="small" tone="muted">Last updated 24 December 2026.</T>
    </Screen>
  );
}
