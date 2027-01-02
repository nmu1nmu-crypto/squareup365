# What GymPal's training advice is based on

Reviewed 23 December 2026. Look again at least once a year, and when the American College of Sports Medicine (ACSM) or the World Health Organization updates its guidance. The numbers live in `supabase/functions/coach/prompts.ts` (AI chat and AI weeks), `src/lib/training.ts` (weekly plan, weights) and `src/lib/trainer.ts` (one-off sessions). Change them together.

This is a review of published research by an AI assistant. No qualified trainer, physiotherapist or doctor has checked it yet. Some papers were read only as an abstract or press release, marked * below.

| Topic | What the evidence says | How sure | In the app |
| --- | --- | --- | --- |
| How often | At least 2 sessions a week for each major muscle group [1, 2]. For growth, frequency matters little once weekly sets are equal [3]. | Good for strength, mixed for growth | Every big muscle at least twice in each weekly plan |
| Weekly sets | About 10 or more a week for growth [1]. Growth is measurable from about 4, and each extra set adds less, more so past about 18 [3]. | Good, though the exact curve is uncertain | Spare time stops going to a muscle at 12 (new), 18 or 22 (experienced) sets. Helping muscles count as half, as in [3]. The three limits are our reading of [3]. |
| Load for strength | About 80% of a one-rep max or more, 2 to 3 sets, done early in the session [1]. | Good | Sets of 6 on big lifts, which is close to 80% with 2 reps spare. Sets of 8 for new people |
| Small lifts | No direct trial behind the exact number. | Practical choice | At least 10 reps on raises, curls and similar |
| Going to failure | No consistent benefit [1]. Growth rises a little closer to failure, strength doesn't [4]*. | Mixed for growth | Stop 1 to 3 reps short |
| Rest | Growth: a small benefit above 60 seconds and nothing clear above 90 [5]. Strength: a 2017 review suggested over 2 minutes for trained lifters [6]*, and a 2026 review found no clear difference [7]*. | Mixed | 90 seconds by default, and people can change it. The Strength, Endurance and HIIT goals set their own, below |
| Adding weight | Go up 2 to 10% once the target is beaten by 1 or 2 reps [8]*. Adding reps builds muscle about as well as adding weight [9]. | Good | Up one step at effort 8 or below. If the step is over 10%, reps build up first. How many reps is an estimate from the Epley formula. |
| Exercise order | Whatever comes first gains the most strength. Growth isn't affected [10]*. | Good | Big lifts first |
| Changing exercises | Some planned variety helps. Too much random change may hold back gains [11]*. | Limited: 8 studies of young men | Rotates between 3 exercises for each body part |
| Bad sleep | About 3% less strength after sleep loss [12]. | Fair | Suggests an easier session, not a rest day |
| Cardio | 150 minutes of moderate or 75 of vigorous activity a week [13]. | Good | Chat mentions it. Plans only add cardio for the HIIT goal. |
| Protein | About 1.6 g per kg a day is enough for most people who lift [14]. | Fair: the likely range is 1.0 to 2.2. | Chat only |

## The four goals

Added 24 December 2026. Setup, the profile, weekly plans, GymPal and Explore all use these four. The words are in `GOALS` (`src/lib/options.ts`).

| Goal | In the app | Based on | How sure |
| --- | --- | --- | --- |
| Strength | Sets of 5 to 8. Plans use 6, or 8 for new people. Rest is 2.5 minutes, or 2 in sessions of 30 minutes or less | [1], [6]*, [7]*. [8]* says 8 to 12 reps for new people, and 3 to 5 minutes of rest on heavy lifts | Good for the load, mixed for the rest |
| Muscle | Sets of 8 to 12 with the person's usual rest | [1, 5]. Growth is similar across a wide range of loads [15] | Good |
| Endurance | Sets of 15 or more with 45 seconds of rest. No heavy barbell lifts when there is another choice | [8]* says more than 15 reps and under 90 seconds. [15] found the extra benefit of light loads small or unclear | Fair at best |
| HIIT | Weights first (2 sets of 10), then 4 to 6 rounds of 30 seconds hard and 60 easy, on no more than 3 days a week. One-off sessions stop at about 30 minutes | [ACE](https://www.acefitness.org/continuing-education/certified/june-2025/8891/ask-ace-how-to-maximize-your-high-intensity-interval-training-workouts/): 2 sessions a week is enough for many people, and long ones make people give up | Fair for fitness. The exact rounds are a practical choice |

A weight used for sets of 6 is not used for sets of 15. The app looks for past sets of about the same length first, then estimates a lighter weight with the Epley formula and rounds down.

## Ready-made routines

Checked 24 December 2026. Long sessions have their own limits, below. Ski routines and a second review of every card were added 25 December. `tests/ready-routines.test.ts` holds the routines in `src/data/routines.ts` to these rules.

| Rule | Based on | How sure |
| --- | --- | --- |
| Done 2 or 3 times a week, with a day between | [1, 2], [NSCA](https://www.nsca.com/education/articles/kinetic-select/determination-of-resistance-training-frequency/) | Good |
| Weekly sets for a muscle stay within 12, 18 and 22 for Beginner, Intermediate and Advanced. Core counts direct sets only, and cardio isn't counted | The limits plans already use | Our reading of [3] |
| HIIT at home: bursts of 20 to 30 seconds for Beginner and up to 40 for Advanced, with rests at least as long | [ACE](https://www.acefitness.org/continuing-education/certified/september-2024/8711/body-weight-interval-training-equipment-free-and-highly-versatile/) suggests 20 to 45 seconds and longer recovery for new people | Fair |
| Lose weight: every routine has cardio, most have lifting too, and the page says food matters most | In 116 trials, 150 minutes of cardio a week went with about 2.8 kg lost [16]. Lifting while eating less looked better than eating less alone for keeping lean mass, though the ranges were wide [17]. HIIT wasn't better than other brisk activity [18]*. [NHS](https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/tips-to-help-you-lose-weight/): 150 minutes a week, and no more than 0.5 to 1 kg a week | Good for small losses, fair for lean mass |
| Each category gets steadily harder: more sets, harder moves or longer intervals. Strength is compared only with itself, because weight does the work there | The higher sets, loads and frequency that [8]* and the [NSCA table](https://www.nsca.com/contentassets/8323553f698a466a98220b21d9eb9a65/foundationsoffitnessprogramming_201508.pdf) give more trained people. The score in the test is our own | Practical choice |
| Muscle definition: at least 8 lifts, 10 or more reps, every muscle but calves trained directly, and the page says body fat matters as much as muscle | ["Toning" is muscle growth plus less body fat](https://uwm.edu/urec/?p=21903), and high reps alone don't do it. The length is what people expect from these sessions, not a proven advantage | Good for the message, practical choice for the length |
| Full body and Home workout routines train chest, back, quads and glutes every time | What Explore promises, and what the full body plans of [Hevy](https://www.hevyapp.com/workout-plans-for-every-fitness-level/) and the [Reddit fitness wiki](https://thefitness.wiki/routines/r-fitness-basic-beginner-routine/) cover each week | Good |
| Full body, Home workout, Muscle definition and Lose weight cards with lifting have a direct glute or hamstring exercise and, with equipment, a real row or pulldown. Helping muscles don't count here | Squat, hinge, push and pull are [basic movement patterns](https://dxpprod.nsca.com/contentassets/3d09f06f0b4c4f6fbd8cc382ed1f3d4a/ptq-10.2.1-progressive-strategies-for-teaching-fundamental-resistance-training-movement-patterns.pdf) | Good |
| Heavy lifts (8 reps or fewer, with weight) come with advice to do two sets of about 6 first, at 40% then 80% of the day's weight | [One study](https://pmc.ncbi.nlm.nih.gov/articles/PMC7558980) found this best for bench press, and one set at 80% best for squats. One rule for both is simpler | Fair |
| Lifting comes before cardio in the same session | [Better leg strength, same fitness](https://pubmed.ncbi.nlm.nih.gov/28783467/)* | Good |
| No bench dips on ready-made cards | They take the shoulder to the end of its range, and [the authors](https://pmc.ncbi.nlm.nih.gov/articles/PMC9603242/) advise against regular use | Fair |
| Cardio at one pace is labelled cardio, not HIIT | It has no intervals. It still sits under the HIIT goal in the filter | Practical choice |
| Minutes use each exercise's own tempo, for both sides, and at least 40 seconds a set | Long and one-sided sets were shown as too short before | Practical choice |
| Beginner: easier exercises and no more than 3 sets of each. Short cardio rounds can go up to 8 | Same as plans for new people | Practical choice |
| Big moves before small ones | [8]*, [10]* | Good for strength |
| At least 2 minutes rest after heavy sets of 8 or fewer | [6]*, [7]*. [8]* says 3 to 5 for trained lifters | Mixed |
| Up to 100 jump landings for Intermediate and 120 for Advanced, none for Beginner. Low hops such as skipping aren't counted | [Common teaching ranges](https://open-exam-prep.com/study-guides/nsca-cpt/mobility-bodyweight-performance/plyometrics), not official policy | Weak |
| The goal on each routine matches its sets: 8 reps or fewer with 2 minutes of rest for Strength, 15 or more reps or short rests for Endurance, intervals or cardio for HIIT | The four goals, above | Practical choice |
| Blue Run Ready and Red Run Ready: squats, lunges, a wall sit, bridges and core work, plus sideways leaps and squat jumps in Red only. Twice a week, starting 6 to 8 weeks before a ski trip | [Nuffield Health's physiotherapist](https://www.nuffieldhealth.com/article/how-to-prepare-your-body-for-the-skiing-season) and [Cleveland Clinic](https://health.clevelandclinic.org/ski-workout) both say 6 to 8 weeks and suggest squats, bridges, planks and side-to-side hops. Wall sits, sets and reps are our choice. We found no direct trial showing that exercises like these prevent ski injuries, and a [review of ski racers](https://pmc.ncbi.nlm.nih.gov/articles/PMC5386612) found none either, so the app doesn't promise it | Fair for fitness, weak for injuries |
| Timed intervals rest at least as long as they work, up to 3 minutes | [FIU handout](https://push.fiu.edu/wp-content/uploads/2019/01/High_Intensity_Interval_Training___Efficient.3.pdf), [ACE](https://www.acefitness.org/continuing-education/certified/june-2025/8891/ask-ace-how-to-maximize-your-high-intensity-interval-training-workouts/) | Fair |

## Starting amounts for holds and floor moves

Checked 2 January 2027. These are the amounts an exercise starts with when someone adds it. Ready-made routines can ask for less, by level. Weighted lifts follow the goal instead, as above.

| Exercise | Starts at | Websites say | How sure |
| --- | --- | --- | --- |
| Plank | 3 × 60 s | naeem's choice. Trainers say to build from 10 up to 60 seconds, and Stuart McGill says [three sets of 10](https://www.tomsguide.com/how-to/plank-exercise-how-long-do-you-need-to-hold-to-work-your-abs) is enough | High end. Beginner cards keep 20 to 30 |
| Superman | 2 × 30 s | naeem's choice. [Healthline](https://www.healthline.com/health/fitness/superman-exercise) and [Cleveland Clinic](https://health.clevelandclinic.org/got-back-pain-try-superman-3-exercises/) count reps with a hold of a few seconds. [Fitbod](https://fitbod.me/exercises/superman-hold) has the long hold as its own exercise | No source found for 30 seconds |
| Side plank from the knees | 2 × 30 s a side | naeem's choice. [HealthLink BC](https://www.healthlinkbc.ca/healthwise/side-plank-beginner): 6 seconds, 3 to 5 times. [ACE](https://www.acefitness.org/resources/pros/expert-articles/7077/low-back-exercises-stuart-mcgill-s-big-three/?topicScope=search): 10 seconds, about 8 times | High end |
| Full side plank | 3 × 20 s a side | [PureGym](https://www.puregym.com/exercises/abs/side-planks/): 15 seconds, building to 30, for 2 to 3 sets. [NASM](https://www.nasm.org/resource-center/exercise-library/side-plank): start with 20 to 30 seconds | Good |
| Child’s pose | 1 × 15 s | naeem's choice. [ColumbiaDoctors](https://www.columbiadoctors.org/health-library/multimedia/child-s-pose/): 15 to 30 seconds, 2 to 4 times | Good |
| Forearm bear plank | 2 × 20 s | [Peloton](https://www.onepeloton.com/blog/bear-plank), for the version on the hands: 10 to 30 seconds | Fair |
| Bird dog | 2 × 8 a side | [Kaiser Permanente](https://healthy.kaiserpermanente.org/health-wellness/health-encyclopedia/he.low-back-pain-exercises.ad1482): 8 to 12. ACE: about 8 | Good |
| Curl-up | 2 × 8 | Kaiser Permanente: 8 to 12. ACE: about 8, held for 10 seconds | Good |
| Lying back extension | 2 × 8 | [NHS, Wigan](https://www.wwl.nhs.uk/media/.leaflets/6214e7c8e2e1f0.63708939.pdf): 10 | Good |
| Back extension bench | 3 × 10, 0 kg | [Fitness Volt](https://fitnessvolt.com/45-degree-hyperextension/): 6 to 15, and add a weight once 15 feel solid | Fair |

## Mobility

Added 25 December 2026. The Warm-up & Stretch and Mobility routines on Explore aren't strength or cardio training, so the rules above don't apply to them. `tests/ready-routines.test.ts` checks these instead.

| Rule | Based on | How sure |
| --- | --- | --- |
| Moving exercises first, then holds | Holds are easier once warm, and long holds just before lifting can take off a little strength | Common practice |
| Full Body Stretch: 30 seconds, twice each, 3 days a week, covering all the main muscles | [ACSM advice, from Harvard Health](https://www.health.harvard.edu/staying-healthy/the-ideal-stretching-routine): 60 seconds in total per stretch, at least 2 to 3 times a week | Good |
| Gentle Back Care: slow floor moves, one round, no sit-ups or loaded bending, and the back care advice at the top of its page | Pelvic tilts, knee hugs, knee rolls, child's pose and cat-cow are in [King's College Hospital's leaflet](https://www.kch.nhs.uk/wp-content/uploads/2023/01/pl-950.1-lower-back-pain.pdf); bridges are in [Cambridge University Hospitals'](https://www.cuh.nhs.uk/patient-information/back-mobility-exercises/). Bird dog and the exact counts are our choice, and lower than the leaflet's. Not reviewed by a physiotherapist | Fair |
| Hip, Shoulder and Ankle Mobility: one hold of 30 seconds each | Usual advice is 10 to 30 seconds, 2 to 4 times. One round keeps it to about 20 minutes, so repeat it for more | Practical choice |
| Hip Mobility: which ten exercises, and their order | They cover bending, opening and turning the hip both ways. Not reviewed by a physiotherapist | Our judgement |
| Shoulder Mobility: which ten exercises, and their order | They cover reaching overhead, full circles, turning the arm inwards, and the upper back and chest. Not reviewed by a physiotherapist | Our judgement |
| Full Body Warm-up: moving exercises only, about 10 minutes, just before training | Same reason as the first row. Which six is our choice: raise the heart rate, then arms, hips, back and squat | Common practice |
| Upper Back and Posture: which six exercises | They turn and extend the upper back and open the chest. It eases stiffness and never promises to fix posture. Not reviewed by a physiotherapist | Our judgement |
| Ankle Mobility: which five exercises | They bend the ankle with the knee straight and bent, since different calf muscles limit each. Not reviewed by a physiotherapist | Our judgement |

## What a session should aim for

Added 24 December 2026. Working targets for one whole-body session. Trainer bodies give sets, reps and rest, but say little about how many exercises to do. The [ACSM and AHA advice](https://worksafe.public-health.uiowa.edu/pubs/bulletin/Physical-Activity-Healthy-Adults-%20ACSM%20-AHA.pdf) for general health is 8 to 10 exercises, and a [2021 review](https://pmc.ncbi.nlm.nih.gov/articles/PMC8449772) puts the least at 3: legs, a pull and a push. So the exercise counts are our judgement, and weekly sets matter more.

| Goal | Exercises | Sets of each | Reps | Rest |
| --- | --- | --- | --- | --- |
| Strength | 3 to 6 | 3 to 5 | 5 to 8 | 2 to 3 minutes |
| Muscle | 5 to 8 | 2 to 4 | 8 to 12 | 60 to 120 seconds |
| Endurance | 5 to 8 | 2 to 4 | 15 or more | 60 seconds or less |
| HIIT | 4 to 6 | 2 to 5 bursts | 20 to 40 seconds | At least as long as the burst |
| Lose weight | 4 to 6 lifts, then cardio | 2 to 4 | 10 to 15 | 45 to 90 seconds |
| Muscle definition | 8 to 10 | 2 to 4 | 10 to 20 | 45 to 75 seconds |

Days a week for all training together: 2 to 3 for Beginner, 3 to 4 for Intermediate and 4 or more for Advanced ([8]*, [NSCA](https://www.nsca.com/education/articles/kinetic-select/determination-of-resistance-training-frequency/)). Weekly sets for a muscle: about 10 for growth [2]. Intermediate and Advanced definition routines gave chest and quads only 6 to 8 sets when done twice a week, so they are now done three times. So are three of the Lose weight ones.

## Long sessions

Added 27 December 2026. These cover the same ground as the long workouts in other gym apps: 9 to 16 exercises, with a little of everything. They are listed as `LONG` in the two tests, because they go past the limits above on purpose.

| Rule | Based on | How sure |
| --- | --- | --- |
| Weekly sets for a muscle stay within 18, 24 and 30 for Beginner, Intermediate and Advanced, with 10 to 12 more for shoulders (which help in every press and row) and core, and 8 more in a six-day week | Growth keeps going up with more sets, but [by less each time](https://sportrxiv.org/index.php/server/preprint/view/537). The numbers are ours | Our judgement |
| No more than 12 counted sets for a muscle in one session, 15 for shoulders, and 14 (17 for shoulders) in a six-day week | Little is gained past about 11 in [one analysis](https://www.eurekalert.org/news-releases/1086804) | Fair |
| No longer than 75, 85 and 90 minutes | Longer sessions get skipped. We drop sets before exercises | Our judgement |
| Beginner: still easier exercises and no more than 3 sets of each, and the page says to do 2 sets for the first two weeks | More than a new person needs, so they start lower | Practical choice |
| Big moves before small ones, and lifting before cardio, whatever order other apps use | As above | Good for strength |

## Supersets

Added 29 December 2026. Exercises joined as a superset are done back to back, with one rest after each round (`src/lib/superset.ts`). Four Lose weight cards use them, matching the same workouts in other gym apps: Lift, Then Ride, Strong Finish, Lift and Move, and Lift and Run Four.

| Rule | Based on | How sure |
| --- | --- | --- |
| Supersets are for saving time, not better results | [19 studies, 313 people](https://pmc.ncbi.nlm.nih.gov/articles/PMC12011898/): about 37% shorter sessions for the same total work. Strength and muscle gains were alike, but only 2 or 3 studies looked at that. They felt harder | Good for time, fair for results |
| Two exercises for the same muscles can share a superset, but not on heavy strength cards | The same review: less total work that way | Fair |
| A small move can ride along with a big one. Otherwise big moves still come first | As above | Practical choice |
| Core comes last in each superset, so it isn't tired just before the first squat or deadlift | Our judgement | Practical choice |
| Minutes count one rest a round, and 15 seconds to get to the next exercise | Our estimate | Practical choice |

## Ski Ready and Cycling

| Rule | Based on | How sure |
| --- | --- | --- |
| Cycling: squats, single-leg work, hinges, calves and core, twice a week, heavier for Advanced | Ten weeks of heavy strength work next to normal riding improved squat strength and 30-second sprint power in [trained cyclists](https://pubmed.ncbi.nlm.nih.gov/27486014/). A 40-minute time trial didn't clearly improve. The exercises, sets and reps are our choice | Fair for sprinting, weak for longer rides |

## A week for each goal

Added 29 December 2026. "Find a routine" under My goal suggests a whole week, put together from the routines on Explore, plus one simpler choice. The weeks are in `src/data/goal-weeks.ts`, `src/lib/goal-match.ts` fills them for someone's days, level and equipment, and `tests/goal-weeks.test.ts` checks every combination. Since 2 January 2027 setup suggests the same week. A workout longer than the time someone has is shortened: steady cardio first, down to half of it next to lifting, then sets, down to two, then the last exercises. That order is a practical choice, not from a study.

| Goal | With 2, 3, 4 and 5 days | Based on | How sure |
| --- | --- | --- | --- |
| Reduce body fat, lose weight | Two full-body lifting days that differ, each ending in cardio. A cardio day in between from 3 days, a second from 4 and a third lifting day at 5 | [UK guidance](https://www.gov.uk/government/publications/physical-activity-guidelines-adults-and-older-adults/physical-activity-for-adults-and-older-adults-19-and-over-text-of-the-infographic): 150 minutes a week and strength on at least 2 days. In [116 trials](https://pmc.ncbi.nlm.nih.gov/articles/PMC11672165/), about 150 minutes of cardio a week went with a useful drop in waist and body fat. Lifting keeps muscle, see "Lose weight" above | Good |
| Gain muscle, even out training | Full body on 2 or 3 days. Upper and lower, or two halves, on 4 days with equipment, and one cardio day at 5 | Each muscle twice a week [1, 2]. Splits and full body do equally well, see below | Good |
| Get stronger | The same, with big lifts for 5 to 8 reps. New people stay on full body and get cardio days instead of more lifting | [1, 2] | Good |
| Get fitter | One day of hard intervals and one of steadier cardio, with 1 or 2 lifting days from 3 days | Intervals raised fitness a little more than steady cardio in [28 trials](https://link.springer.com/10.1007/s40279-015-0365-0), and both worked. Two strength days as in the UK guidance, which 2 or 3 days a week can’t fully fit | Good that both work, practical choice for the mix |
| Move more freely | Stretching days, with lifting on the days between | Strength training and stretching did about equally well for range of motion in [11 studies](https://pmc.ncbi.nlm.nih.gov/articles/PMC8067745/) | Fair: small and very different studies |

- Cardio next to lifting didn’t hold back muscle or strength in [43 studies](https://pmc.ncbi.nlm.nih.gov/articles/PMC8891239/). It took a little off explosive strength, more so in the same session.
- Without a cardio machine, the cardio days are short intervals. The app says a walk, run or ride outside can replace them, and to build up to 150 minutes.
- When nothing at someone’s level fits their equipment, an easier level is used.
- Which routines pair up is our choice. No trainer has checked it yet.

## Pairs

Added 29 December 2026. Lose weight had grown to 28 cards. Nine pairs of full-body routines that already took turns in the weeks above are now one card each (`READY_PAIRS` in `src/data/ready-weeks.ts`), on Monday and Thursday unless someone picks other days. Each half keeps its id and its own page. Three cards went because others covered them: Lift and Row, The Long One and Four-Day Mix. Don't reuse their ids (`lose-row`, `lose-long`, `week-mix`): people's copies still have them. `tests/ready-pairs.test.ts` checks this.

## Ready-made weeks

Added 25 December 2026. The long ones from 27 December, with two Beginner weeks and two of six days, follow "Long sessions" above instead of this table. In those, no big muscle has its own main lift two days running. `src/data/ready-weeks.ts` holds cards with 2 or 4 different workouts, and `tests/ready-weeks.test.ts` checks them.

| Rule | Based on | How sure |
| --- | --- | --- |
| Intermediate and Advanced only, apart from two long Beginner weeks that train most muscles twice | New people do well on 2 or 3 days, the others on 3 to 4 or more [8]*, NSCA | Good |
| Upper and lower body take turns, Monday, Tuesday, Thursday and Friday | The NSCA's own example of a four-day split | Good |
| Splitting is for time and variety, not better results | With the same weekly sets, splits and full body did equally well in [14 studies](https://pubmed.ncbi.nlm.nih.gov/38595233/) | Good |
| At least 10 sets a week for chest, back, quads and glutes, and within the 18 and 22 limits above. A set counts half for muscles that only help | [2], [3] | Good for 10, our reading for the limits |
| No more than 11 counted sets for a muscle in one session | Growth levels off around there in [one analysis](https://www.eurekalert.org/news-releases/1086804) | Fair |
| 5 to 6 exercises for strength, 6 to 7 for muscle and weight loss, 8 for definition | The table above | Our judgement |
| Lose weight days end with 15 to 20 minutes of cardio | 150 minutes a week is the aim, so walks fill the rest | Fair |

## Known gaps

- With no equipment, the back and biceps each have one direct exercise: the lying Y raise and the towel curl. Both are light, so pulling needs at least a band, a bar or a dumbbell to progress for long.
- Resting heart rate as a sign of a hard day is a common rule of thumb. This review didn't look for evidence on it.
- Most studies are short and use young adults, so advice for older people is less certain.

## Sources

1. [ACSM position stand, 2026](https://experts.mcmaster.ca/scholarly-works/3873753): 137 systematic reviews, over 30,000 people
2. [ACSM summary of the 2026 guidelines](https://acsm.org/resistance-training-guidelines-update-2026/)
3. [Pelland and others, weekly sets and frequency](https://sportrxiv.org/index.php/server/preprint/view/460): 67 studies, read as a 2024 preprint
4. [Robinson and others, closeness to failure, 2024](https://www.eurekalert.org/news-releases/1053119): 55 studies
5. [Singer and others, rest and growth, 2024](https://www.frontiersin.org/articles/10.3389/fspor.2024.1429789/full): 9 studies
6. [Grgic and others, rest and strength](https://www.pubmed.gov/28933024/): 23 studies
7. [Men and others, rest and strength, 2026](https://news-medical.net/news/20261209/Does-resting-longer-between-sets-really-make-you-stronger.aspx): 21 studies
8. [ACSM position stand, 2009](https://pubmed.ncbi.nlm.nih.gov/19204579/)
9. [Plotkin and others, adding reps or weight, 2022](https://peerj.com/articles/14142): one trial, 38 people finished
10. [Nunes and others, exercise order](https://www.pubmed.gov/32077380/)
11. [Kassiano and others, varying exercises, 2022](https://pubmed.ncbi.nlm.nih.gov/35438660/)
12. [Craven and others, sleep loss, 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9584849)
13. [UK Chief Medical Officers' guidelines](https://gov.uk/government/publications/physical-activity-guidelines-adults-and-older-adults/physical-activity-for-adults-and-older-adults-19-and-over-text-of-the-infographic)
14. [Morton and others, protein, 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5867436/): 49 studies
15. [Schoenfeld and others, loading for strength, growth and endurance, 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC7927075/)
16. [Jayedi and others, aerobic exercise and weight loss, 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11672165/): 116 trials, 6,880 people, few longer than 48 weeks
17. [Exercise types while eating less, 2025](https://www.frontiersin.org/articles/10.3389/fnut.2025.1579024/full): 62 trials
18. [ACSM consensus statement on activity and body weight, 2024](https://experts.umn.edu/en/publications/physical-activity-and-excess-body-weight-and-adiposity-for-adults/)

AI-written plans score better with experts when the prompt has more detail about the person ([2025 study](https://pmc.ncbi.nlm.nih.gov/articles/PMC11963122/)), and tend to be vague about effort ([2025 study](https://pmc.ncbi.nlm.nih.gov/articles/PMC12492345/)). That is why the prompt includes level, time, weekly sets and next weights.

## My goal

Added 28 December 2026. These are in `REVIEW` in `supabase/functions/coach/prompts.ts` and `src/lib/ask.ts`.

| Rule | Based on | How sure |
| --- | --- | --- |
| For less body fat, keep lifting and add cardio | [36 studies](https://pmc.ncbi.nlm.nih.gov/articles/PMC12107660/): cardio, alone or with lifting, took off more kilos of fat than lifting alone, and over 10 weeks or more lifting kept more muscle than cardio alone. The change in body fat percentage was no different between them | Fair. Diet wasn't controlled |
| Body fat changes under 1.5 points may only be the scale | Readings moved by 1.2 to 1.6 points from [Monday to Friday](https://pmc.ncbi.nlm.nih.gov/articles/PMC4580369/) in 86 young men | Fair, for one group and two devices |
| Check in after a month | Long enough to see a trend past that noise. The length is our choice | Practical choice |
| No body fat target under 10%, and no weight target more than 10% away | Safety limits of our own. We don't know someone's sex or height | Our judgement |
| At least 7 hours of sleep | General advice for adults | Good |
