# SquareUp365

Gym and home workout app for iPhone, iPad, iPhone Duo, Samsung Galaxy Z Fold and other Android phones. Built with Expo (React Native) and TypeScript.

The app works offline without any server: onboarding, plans, exercise demos, set logging, weight suggestions and stats all run on the device. Sign-in, backup and the AI coach chat turn on once a Supabase project is connected.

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

## Connect the server

1. Create a Supabase project for this app only.
2. Run `supabase link`, `supabase db push`, then `supabase functions deploy coach` and `supabase functions deploy delete-account`.
3. Run `supabase secrets set ANTHROPIC_API_KEY=...`. The key stays on the server and is never in the app.
4. Copy `.env.example` to `.env` and fill in the project URL and publishable key.

The coach uses Claude Haiku 5.5, limited to 40 requests per person per day.

## Layout

Screens follow the window width, not the device, so folding, unfolding and split screen all work. Under 600 points is one column, 600 and up is two, and 900 and up gets a denser exercise grid. See `src/lib/hooks.ts`.

## Browser preview

`npm run export:web && npm run preview` builds `dist-preview/`, a page that shows the app at each device size.

## Roadmap

- Clips for the last two exercises
- Test on real devices
- Connect the server
- Decide the free exercise count and connect payments
- Apple Watch app, once the phone app is fully working
