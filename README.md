# SquareUp365

Gym and home workout app for iPhone, iPad, iPhone Duo, Samsung Galaxy Z Fold and other Android phones. Built with Expo (React Native) and TypeScript.

The app works offline without an account: onboarding, plans, exercise demos, set logging, weight suggestions and stats all run on the device. Signing in adds backup.

## Run it

```bash
npm install
npx expo start          # scan the QR code, or press i / a for a simulator
npm run lint && npm run typecheck && npm test
```

## Add exercises and clips

1. Add an entry to `src/data/exercises.ts`. An exercise without clips shows a placeholder.
2. Put its files in a folder named after the id:
   - `<id>/<id>-<male|female>-<ember|ice>.mp4`
   - `<id>/heatmap-<male|female>-<ember|ice>.jpg`
3. Run `npm run sync-media -- <folder that holds the id folders>` (needs ffmpeg).

Ice versions are optional. Missing ones are made from Ember by rotating the colour. The app never shows the other body's clip as a fallback.

Still to be filmed: `goblet-squat` and `split-squat`.

## Premium

`src/lib/premium.ts` holds the switch. It is off, so everything is free. Set `enabled: true` with either `freeExercises` or `premium: true` on individual exercises. Payments are not connected yet.

## Server

Sign-in, backup, account deletion and the coach run on the Supabase project `squareup365` (`unxoyokcdedsxwezoyet`, London). The database and both functions are deployed. The project URL and publishable key are in `.env`. They ship inside the app, so they are public by design. Never put a secret there.

Before anyone outside the Supabase team can sign in:

1. **Email sending.** Supabase's built-in sender only delivers to team members. Add an SMTP provider such as Resend under Authentication > Emails > SMTP Settings.
2. **Code in the email.** The app asks for a code, but the default emails send a link. Change the body of both "Confirm signup" and "Magic link" to:

   ```html
   <h2>Your SquareUp365 code</h2>
   <p>Enter this code in the app: <strong>{{ .Token }}</strong></p>
   ```

To turn on the coach chat, set the secret with `supabase secrets set ANTHROPIC_API_KEY=...`, then set `EXPO_PUBLIC_COACH_ENABLED=1` in `.env`. It uses Claude Haiku 5.5, limited to 40 requests per person per day.

To change the server later, run `supabase link`, `supabase db push` and `supabase functions deploy`.

## iPhone and iPad builds (TestFlight)

The "iOS to TestFlight" workflow builds, signs and uploads the app. Run it from the Actions tab. It needs four repository secrets, with the same values as the squareUp repo: `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` and `APPLE_TEAM_ID`.

The first run registers `com.squareup365.app` with Apple, then stops until the app exists in App Store Connect. `IOS_DIST_CERT_P12` and `IOS_DIST_CERT_PASSWORD` are optional. Without them each run makes a temporary certificate and Apple emails when it is revoked.

## Layout

Screens follow the window width, not the device, so folding, unfolding and split screen all work. Under 600 points is one column, 600 and up is two, and 900 and up gets a denser exercise grid. See `src/lib/hooks.ts`.

## Browser preview

`npm run export:web && npm run preview` builds `dist-preview/`, a page that shows the app at each device size.

## Roadmap

- Clips for the last two exercises
- Test on real devices
- Set up sign-in emails and the coach key
- Decide the free exercise count and connect payments
- Apple Watch app, once the phone app is fully working
