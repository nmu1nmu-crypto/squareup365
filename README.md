# SquareUp365

Gym and home workout app for iPhone, iPad, iPhone Duo, Samsung Galaxy Z Fold and other Android phones. Built with Expo (React Native) and TypeScript.

The app works without an account. The first screen offers sign-in, and only backup, the AI features and feedback need it. Everything else works offline: plans, set logging, weight suggestions and stats all run on the device, and exercise clips are saved ahead of time (see Exercise media). Backup is a separate choice.

The first open (`src/app/welcome.tsx`) is an animated introduction and sign-in, then the setup questions (`src/app/onboarding.tsx`), then the privacy choice and Apple Health. Someone whose account has a backup is offered it straight after sign-in and skips the questions. The last question asks for set days or, for people whose days change, a number of sessions, which opens Today in its sessions view. Android's back button goes back one step (`useBack` in `src/lib/hooks.ts`). `placeFor` in `src/lib/account.ts` decides which screen comes next. Sign-in is optional ("Not now"), because Apple's review rule 5.1.1(v) asks for apps to work without a login unless their main features need an account. `SIGN_IN_REQUIRED` in `src/lib/account.ts` would make it required again.

What's in it:

- **Build a workout** (`src/app/trainer.tsx`, `src/lib/trainer.ts`), in the plus menu: builds a session from the muscles, goal, time, energy and equipment you pick, or from a typed or dictated sentence. It is plain rules on the device, not AI. The evidence behind the rules and the AI prompts is in `docs/training-evidence.md`. The AI chat is called GymPal (`src/app/coach.tsx`), and that name lives in `TRAINER_NAME`.
- **Supersets** (`src/lib/superset.ts`): neighbouring exercises in a routine that share a `group` are done back to back, with one rest after each round. People join them from an exercise's menu, in the routine editor or on Today. The live workout leads from one to the next.
- **My goal** (`src/app/ask-ai/`, `src/lib/ask.ts`), the pill at the top of Routines (`src/components/goal-pill.tsx`), which opens a summary: pick a goal such as less body fat or more muscle. **Find a routine** suggests a best week for the goal, level, days and equipment, put together from routines on Explore, plus one simpler choice. It runs on the phone, with no AI or account (`src/data/goal-weeks.ts`, `src/lib/goal-match.ts`; the reasons are in `docs/training-evidence.md`). **Check mine** has the `coach` function review the chosen routines (`REVIEW` in `prompts.ts`), and can be repeated at any time. The answer is checked against our library, equipment and limits, and nothing changes until the person taps Use this. A month later a card on Routines, and a reminder if they asked for one, takes the new number and offers a fresh review. Goals and answers stay on the device. It is kept a fitness tool on purpose: no medical history, documents or conditions, because acting on those could make the app a regulated medical device. People pick **Movements to leave out** instead (`src/lib/movements.ts`), which every plan respects on the device. Apple Health is only used on the phone here (`healthFacts`), because Apple doesn't allow passing it to a company that isn't a health or fitness service.
- **Taking out personal details** (`supabase/functions/coach/redact.ts`): anything people wrote is cleaned on the phone before it goes to the AI, and again on the server.
- **Today and Routines** (`src/app/(tabs)/index.tsx`, `routines.tsx`): Today shows the day's routine and becomes the live workout once you start. Its list button opens a small menu (`src/components/view-menu.tsx`): one day or the whole week, or the same plan as numbered sessions for people without fixed days, one at a time or all together (`src/components/week-list.tsx`). Sessions are the week's training days in order. The next one is the first not done, any can be done on any day, and after the last it starts again at session 1 (`roundOf` in `src/lib/week.ts`). The app remembers which view you had open. Routines shows what is up next, then every routine with its days. Swiping a row, or its three dots, offers archive and delete. An archived routine leaves the lists and the week until it is restored (`archived.tsx`). Explore (`ready/`), opened from the button above the menu, shows the ready-made ones as posters, one at a time. The name at the top changes the kind of workout, and the round button filters by goal and equipment. Every routine is pictured by one of its exercises (`src/lib/lead.ts`), cut close by `src/components/figure.tsx`. Each also has one of the six theme colours (`src/lib/tint.ts`), on its card on Explore and in Routines. Everything else, including the page a card opens, keeps the theme the person chose. The four goals (Strength, Muscle, Endurance and HIIT) are the same everywhere and live in `GOALS` in `src/lib/options.ts`.
- **Live workout** (`src/components/live-workout.tsx`): the list stays on screen, and the bar under it (`set-timer.tsx`) starts and finishes sets and counts the rest. Tapping the time opens the big timer, and the app remembers that until it is shrunk again. Tapping the exercise's video enlarges it in place with its form cues (`form-guide.tsx`) while everything keeps running. **Just train**, in the workout's … menu, swaps all that for one clock: exercises can be ticked off, and End workout asks whether to save the exercises or only the time (`finish` in `src/lib/store.ts`). It is kept in the profile as `justTrain`. A tip on the first workout offers the choice (`tips.tsx`). A workout saved with its time only has no exercises.
- **Swipes, … menus and Undo**: swiping left only ever removes something (`SwipeList`, `SwipeRow`), and everything else you can do with a thing is in its … menu, which offers the removal too. Small removals happen at once with Undo (`offerUndo`). Deleting a routine or a workout asks first.
- **App icon shortcuts**: holding the icon on iPhone offers Start today’s workout and Quick start. They are listed in `app.json`, handed over by the small native module in `modules/app-shortcut` and acted on in `src/lib/app-shortcut.ts`. Not built for Android.
- **The week** (`src/lib/week.ts`) points each weekday at one of the person's routines, with changes for a single date kept apart. A suggested week (2 to 5 days, fitted to how long you have) is turned into normal routines that can be edited, and nothing rebuilds it unless the person asks. Weeks sync inside the profile.
- **Your equipment** per place, from 75 pictured pieces (`src/data/equipment.ts`), including which dumbbells you own. Suggestions only use those. An exercise names what it needs in `needs`; pieces no exercise needs yet can still be picked.
- **History** (`src/app/(tabs)/history.tsx`): one tab for the weekly chart, calendar, goals, monthly and weekly summaries, every workout, awards and body measures.
- **Apple Health** (`src/lib/health.ios.ts`): off until switched on in the first open or in the profile. It saves finished workouts, how hard they felt from 1 to 10 (iOS 18 and later, through the small native module in `modules/workout-effort`), and the weight, body fat and waist you enter. It reads weight, body fat, waist and height for body measures, heart rate and active calories for workout summaries and the History tab, the distance of runs and walks a watch recorded during a workout, and sleep and resting heart rate for GymPal's easier-day suggestion (`src/lib/readiness.ts`). Nothing read from Health is backed up or sent to the AI chat, and it must stay that way: Apple's rules 5.1.2(i) and 5.1.3 restrict sharing it. The app has no way to measure calories, so it never saves them. Health Connect for Android is not built yet.
- **Apple Watch app** (`targets/watch`, SwiftUI, because React Native doesn't run on a watch): starts one of the person's routines, runs it without the phone, and sends it back when it ends. It never changes a routine. See "Apple Watch app" below.
- **Timed exercises**: an exercise with `timed` is a hold or cardio, and its reps are seconds everywhere (`src/lib/types.ts`). The set timer runs to the target and logs the time.
- **Back care** (`src/app/back-care.tsx`): gentle exercises with advice to read first. Plans, GymPal and the coach never add the ones marked `manual`. Have a physiotherapist check the section before the public launch.
- **Stretch & mobility** (`src/app/stretch.tsx`): moves with `stretch: 'before'` to warm up and `'after'` to hold once training is done. Always `manual`. They never count as training a muscle, set records or ask for more. Explore opens on Warm-up & Stretch, with Full Body Warm-up and Full Body Stretch, and has a Mobility kind with Gentle Back Care, Upper Back and Posture, and Hip, Shoulder and Ankle Mobility (`mobility-` ids in `src/data/routines.ts` for all seven). They have no goal, because they aren't training for any of the four, and no level, so they show whichever level is picked, and each says in `care` what to feel and who should ask first. Gentle Back Care always shows the back care advice.
- **Feedback and requests** (`src/app/feedback/`, `src/lib/feedback.ts`): people ask for an exercise or equipment, or say something about the app, from Profile or from a search that found nothing. They can follow it under What you’ve sent. Requests with the same name are counted together. Everyone’s feedback shows them to the owner only, without names or emails. The database checks who that is: add the account's user id to the `owners` table by hand.
- **Practice workout** (`src/components/tour.tsx`, `tour-layer.tsx`, `src/lib/practice.ts`): a hands-on tour over the live pages, offered once after setup and always in Profile. The steps and their words are in `src/lib/tour-steps.ts`. Pages mark what can be lit up with `spot('…')`, and report a tap that isn't visible in the store with `did('…')`. While it runs, `beginPractice` in `store.ts` puts the person's data aside, so nothing done in it is saved, backed up or sent to Apple Health. Check `practising()` before adding anything new that leaves the store.
- **Guided tour** (`src/app/tour.tsx`): opened from Profile. Its pictures in `assets/tour` are cropped screenshots (780 × 1040) of our own pages, so take new ones when those pages change.
- **Rest alert** (`src/lib/rest-alert.ts`, `rest-speaker.ts`): during a rest a voice says “10 seconds rest remaining” and, with 1 second left, “Next set”. The next set's timer then starts by itself (`live-workout.tsx`), counted from the end of the rest even if the phone was locked, and the exercise clip stands still until it does. With the app open it is played over any music, which gets quieter for it. The − and + buttons beside the timer change that rest by 10 seconds a tap, and the voice, alerts and next set follow. With the phone locked, two local notifications carry the same recordings as their sound. No push server. Voice during rest in Profile picks one of eight voices (`VOICES` in `src/lib/rest-lines.ts`, Amelia by default) or turns it off. The recordings in `assets/voice` were made with ElevenLabs. A new one also goes in `src/lib/rest-sources.ts` and in the `sounds` list in `app.json`.

## Run it

```bash
npm install
npx expo start          # scan the QR code, or press i / a for a simulator
npm run lint && npm run typecheck && npm test
```

## Add exercises and clips

1. Add an entry to `src/data/exercises.ts`. An exercise without clips shows a placeholder.
2. Put its files in a folder named after the id:
   - `<id>/<id>-<male|female>-<ember|ice|green>.mp4`
   - `<id>/heatmap-<male|female>-<ember|ice|green>.jpg`
3. Run `npm run sync-media -- <folder that holds the id folders>` (needs ffmpeg).

The picture for exercises people make themselves is `own-exercise/<male|female>-ember.png` in the same folder.

4. Commit `assets/media`, `src/data/media.generated.ts` and `src/data/figures.generated.ts` together. The last one says where the figure is in each picture. Once they reach `main`, the clips go online by themselves.

After a merge conflict in either generated file, take either side and run `npm run sync-media` without a folder.

Ice and Green versions are optional. Missing ones are made from Ember by rotating the colour. The app never shows the other body's clip as a fallback.

## Exercise media

Posters ship inside the app. Clips and muscle maps don't, which keeps the app small. The "Publish exercise media" workflow copies them from `assets/media` on `main` to the public `exercise-media` bucket in Supabase, and the app downloads them (`src/lib/offline-media.ts`):

- Everything in the current workout and the person's routines is saved ahead of time, in their body and theme only. That is about 150 KB an exercise.
- Any other exercise is downloaded and kept the first time it is opened. Without signal it shows its poster, form cues and muscle list.
- A live workout plays the clip on a loop, silent, over the poster (`MovingPoster` in `src/components/demo.tsx`). With Reduce Motion on, it stays a poster.
- Files live in the cache folder, so they aren't in phone backups. Old versions and unused colours are cleared when the app opens.

To see clips that aren't on `main` yet, serve the folder and point the app at it. On a phone, use the computer's network address instead of `localhost`:

```bash
npx serve assets/media -l 8090 --cors
EXPO_PUBLIC_MEDIA_URL=http://localhost:8090 npx expo start --web
```

Supabase's free plan allows 5 GB of cached downloads a month for the whole organization, sign-in included, so check the usage page as people join. To host the files elsewhere, copy `assets/media` there and set `EXPO_PUBLIC_MEDIA_URL`. Leave the bucket in place for people who haven't updated.

## Muscle map

`scripts/build-body-map.py` cuts the front and back figures and one layer per body part from the heatmap images into `assets/body/`, and writes `src/data/body.generated.ts`. It needs `opencv-python-headless`.

## Premium

`src/lib/premium.ts` holds the switch. It is off, so everything is free. Set `enabled: true` with either `freeExercises` or `premium: true` on individual exercises. Payments are not connected yet.

## Server

Sign-in, backup, account deletion and the coach run on the Supabase project `squareup365` (`unxoyokcdedsxwezoyet`, London). The database and both functions are deployed. The project URL and publishable key are in `.env`. They ship inside the app, so they are public by design. Never put a secret there.

On iPhone and iPad the main sign-in is Sign in with Apple (`src/lib/apple.ios.ts`), with an email code below it. It needs the Apple provider switched on in Supabase (Authentication > Sign In / Providers > Apple) with `com.squareup365.app` as the client ID. The secret key stays empty, because that is only for web sign-in. The TestFlight workflow turns the permission on for the app ID.

On Android the main sign-in is Google (`src/lib/google.android.ts`), with an email code below it. In Google Cloud it needs a Web client, whose ID goes in `EXPO_PUBLIC_GOOGLE_CLIENT_ID` in `.env` and, with its secret, in Supabase (Authentication > Sign In / Providers > Google), and an Android client for `com.squareup365.app` with the SHA-1 of the key that signed the installed app. Play signs with its own key (Play Console > App integrity), so testers need that one. The button is hidden while the ID is empty.

Apple also asks apps to end that link when someone deletes their account (`supabase/functions/delete-account/apple.ts`). This needs a key: in the Apple Developer site, under Certificates, Identifiers & Profiles > Keys, make one with "Sign in with Apple" on for `com.squareup365.app` and download the .p8 file. Then add three secrets under Edge Functions > Secrets in Supabase: `APPLE_TEAM_ID`, `APPLE_KEY_ID` and `APPLE_PRIVATE_KEY` (the whole text of the file). Until then the account is still deleted, and the app tells the person how to unlink it in Settings.

Before anyone outside the Supabase team can sign in by email:

1. **Website.** The email shows the logo from squareupgym.com and links to its privacy and terms pages. Put the files in `site/` online there first.
2. **Email sending.** Codes go out through the info@squareupgym.com mailbox on Hostinger (Authentication > Emails > SMTP Settings: `smtp.hostinger.com`, port 465, the address as the username). That plan allows 100 emails a day, so move to a bigger one before a busy launch.
3. **Code in the email.** The app asks for a code, but the default emails send a link. Under Authentication > Emails, paste `supabase/templates/code.html` into both "Confirm sign up" (first sign-in) and "Magic link or OTP" (every one after), with the subject `Your squareUpGym code`. The app never triggers the other templates.

## Website

`site/` is squareupgym.com: a front page, a download page, contact, privacy and terms. The pages are written by `scripts/build-site.mjs` and styled by `scripts/site.css`. The legal words live once, in `src/data/legal.json`, and the app shows the same ones. After changing them, run `npm run build:site` and commit. Hostinger serves the branch `site-live`, which holds only the files in `site/`. Update it with `git push origin $(git subtree split --prefix site):site-live`, then pull it again in Hostinger (Websites > squareupgym.com > Git).

On launch day, put the store addresses in `src/data/stores.json`, run `npm run build:site` and publish. Each store's badge replaces its "Coming soon" label, and `/get.html` starts sending phones to their store. The QR code (`site/img/qr-get.svg`) always opens `/get.html`, so it never changes and is safe to print. Keep that address, and `/icon-512.png`, `/privacy.html` and `/terms.html`, which the sign-in email uses.

### Shared routines

A routine is shared as `squareupgym.com/r/<code>`. The app saves it with `share_routine` and reads it with `shared_routine` (the `shared_routines` migration). Signed out or offline, the whole routine goes inside the link instead (`/r/?d=…`).

- iPhones with the app open it straight in the app, because `app.json` lists the domain and `site/.well-known/apple-app-site-association` lists the app. iPhones read that file when the app is installed or updated, so publish the website before a build that changes it. `src/app/+native-intent.ts` receives the link.
- Everyone else sees `site/r/index.php`, which also gives chat apps the title and picture. It is written by `npm run build:site` from `scripts/shared-routine.php`. Run that after adding exercises, so the page knows them.

GymPal chat needs two secrets on the `coach` function (Edge Functions > Secrets): `ANTHROPIC_API_KEY` and `OPENROUTER_API_KEY`. It asks Claude Haiku 5.5 first. When Claude says the credit or spend limit has run out, the same question goes to GLM 5.3 through OpenRouter (`supabase/functions/coach/ai.ts`). Every request tries Claude first, so it switches back by itself when the credit renews. Other Claude errors don't switch. Keep auto-reload off in the Claude Console, or the credit never runs out and extra use is charged. Each person gets 40 requests a day.

`EXPO_PUBLIC_COACH_ENABLED=1` in `.env` shows the chat in the app. People must be signed in to use it.

Supabase pauses a free project after a week with too little database activity. The "Keep Supabase awake" workflow makes a small read every four hours to prevent that. Delete it once the project is on a paid plan. GitHub turns schedules off after 60 days without repository activity, so switch it back on from the Actions tab after a long break.

To change the server later, run `supabase link`, `supabase db push` and `supabase functions deploy`.

## iPhone and iPad builds (TestFlight)

The "iOS to TestFlight" workflow builds, signs and uploads the app. Run it from the Actions tab. It needs four repository secrets, with the same values as the squareUp repo: `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` and `APPLE_TEAM_ID`.

If the build is cancelled after 15 minutes with no Mac assigned, GitHub had none free. Run it again and choose `macos-26-intel`.

The first run registers `com.squareup365.app` with Apple, then stops until the app exists in App Store Connect. `IOS_DIST_CERT_P12` and `IOS_DIST_CERT_PASSWORD` are optional. Without them each run makes a temporary certificate and Apple emails when it is revoked. If a stopped run leaves one behind, run the workflow with its ID in the `tidy` box.

## Android builds (Google Play)

The "Android to Google Play" workflow checks the app on a simulated phone (`scripts/try-android.sh`, `.maestro/first-run.yaml`), then builds and signs the bundle for Google Play. It needs two repository secrets, `ANDROID_KEYSTORE_BASE64` and `ANDROID_KEYSTORE_PASSWORD`: the upload key, a PKCS12 keystore with the alias `upload`. It is this app's own, not squareUp's. Without them the build still runs, but nothing can be uploaded. If the key is lost, reset it in Play Console.

Google wants the first bundle uploaded by hand: download it from the run's page and add it in Play Console under Testing > Internal testing. After that, add the secret `PLAY_SERVICE_ACCOUNT_JSON` (a service account with "Release to testing tracks" for this app) and the variable `PLAY_RELEASE_STATUS` set to `completed`, and each run goes to the internal testers by itself.

Android has no Apple Health or icon shortcuts. Android delivers alerts on time only if the person allows exact ones, which Profile offers. Links to squareupgym.com/r/ open the website there, whose button opens the app.

## Apple Watch app

`@bacons/apple-targets` adds the watch target from `targets/watch` at prebuild. It has its own app ID, `com.squareup365.app.watchkitapp`, which the TestFlight workflow registers and signs. It needs watchOS 26.

- `Core/` holds the rules with no screens in them: the plan (`Plan.swift`), a workout under way (`Session.swift`) and the wording (`Words.swift`). They follow the phone's rules, so change both sides together. Test them on a Mac with `swift test --package-path tests/watch`.
- `App/` holds the state (`Trainer.swift`), Apple Health (`Health.swift`), the phone link (`PhoneLink.swift`) and the Action button. `Views/` holds the screens.
- The phone sends its plan whenever a routine, a setting or a workout changes (`src/lib/watch-plan.ts`, `src/lib/watch.ts`, `modules/watch-link`). A finished workout waits on the watch until the phone lists it as received, and lands in History once.
- While a workout runs, the watch tells the phone which exercise it's on, the sets done and any pause (`Core/Live.swift`), and Today shows it (`src/components/on-watch.tsx`). With the phone app open that is a message after every set. With it closed iOS passes on the newest state in its own time, and opening the app asks again. Only the watch can change that workout, until someone picks "Use the phone instead": the phone then carries it on with its sets and clocks (`takeOver` in `src/lib/store.ts`), and the next plan names it in `taken`, so the watch lets go of it. Heart rate and calories are never in it.
- Pause can also come from outside our screens, from the workout card in the Smart Stack or from pressing the crown and side button together. `Trainer.follow` keeps our clocks in step with it.
- The set screen has two looks, Numbers and Picture, chosen under Preferences in Profile. The row only shows when an Apple Watch is paired.
- Double Tap presses the one big button on screen (`handGestureShortcut`). The Action button on an Ultra calls `Trainer.press()`, which does the same next step from any page, and starts the next session when none is running. Both buttons together pause and resume.
- The watch saves the workout, heart rate and calories to Apple Health, and the phone then doesn't save it again. Health numbers never leave the watch any other way. Heart rate zones need watchOS 27, and a build made with Xcode 27.
- `targets/watch/pictures` holds small pictures made by `npm run sync-media`. Commit them with the clips.
- The "Check the watch app" workflow compiles it, runs the tests and takes a picture of every screen (`scripts/watch-screens.sh`, posed by `App/Demo.swift`). Its `taps` job presses Pause and Resume as a finger would (`tests/watch-taps`, added to the Xcode project by `scripts/watch-taps.rb`). Put `[phone]` in the commit message to also compile the phone app with the watch app inside.

## Layout

Screens follow the window width, not the device, so folding, unfolding and split screen all work. Under 600 points is one column, 600 and up is two, and 900 and up gets a denser exercise grid. See `src/lib/hooks.ts`.

## Browser preview

`npm run export:web && npm run preview` builds `dist-preview/`, a page that shows the app at each device size.

## Roadmap

- Test on real devices, including Apple Health and the rest alert
- Have the privacy policy and terms checked before launch
- Health Connect with the first Android build
- Set up sign-in emails and the coach key
- Decide the free exercise count and connect payments
- Apple Watch: a watch face complication, and the Pro lock once payments work
