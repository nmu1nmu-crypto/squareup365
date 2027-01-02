import { EXERCISES, isUnder } from '@/data/exercises';
import { toExercise } from '@/lib/library';
import { exerciseIndex, searchEquipment, searchExercises } from '@/lib/search';

const index = exerciseIndex(EXERCISES);
const names = (q: string) => searchExercises(index, q).items.map((e) => e.name);

describe('exercise search', () => {
  it('shows everything, in the usual order, when nothing is typed', () => {
    expect(searchExercises(index, '  ').items).toEqual(EXERCISES);
  });

  it.each([
    ['pushups', 'Push-up'],
    ['press ups', 'Push-up'],
    ['kettle bell swing', 'Kettlebell swing'],
    ['skullcrusher', 'Skull crusher'],
    ['rdl', 'Dumbbell Romanian deadlift'],
    ['ohp', 'Barbell overhead press'],
    ['front raises', 'Dumbbell front raise'],
    ['plate raise', 'Plate front raise'],
    ['one arm lat pulldown', 'Single-arm lat pulldown'],
    ['lat pulldown', 'Lat pulldown'],
    ['pec deck', 'Pec fly machine'],
    ['flyes', 'Dumbbell fly'],
    ['farmers walk', 'Farmer’s carry'],
    ['childs pose', 'Child’s pose'],
    ['running', 'Treadmill run'],
    ['trx', 'Strap row'],
    ['lower back', 'Lower back machine'],
    ['calves', 'Calf raise'],
    ['curl', 'Dumbbell curl'],
    ['bench', 'Barbell bench press'],
    ['glute drive', 'Machine hip thrust'],
    ['prowler', 'Sled push'],
    ['sled drag', 'Backward sled pull'],
    ['star jumps', 'Jumping jacks'],
    ['diamond push up', 'Close-grip push-up'],
    ['tricep dips floor', 'Floor triceps dip'],
    ['jump squats', 'Squat jump'],
    ['full side plank', 'Full side plank'],
    ['side bridge', 'Full side plank'],
    ['commando plank', 'Plank to push-up'],
    ['bear hold', 'Forearm bear plank'],
    ['plank', 'Plank'],
    ['burpees', 'Burpee'],
    ['hollow body', 'Hollow hold'],
    ['donkey kicks', 'Donkey kick'],
    ['bum kicks', 'Butt kicks'],
    ['smith bench', 'Smith machine bench press'],
    ['lunges without weights', 'Bodyweight lunge'],
    ['reverse hyperextension', 'Reverse hyper'],
    ['pigeon pose', 'Pigeon stretch'],
    ['90 90', '90/90 hip switch'],
    ['hip mobility', '90/90 hip switch'],
    ['wall angels', 'Wall slide'],
    ['soleus stretch', 'Bent-knee calf stretch'],
    ['ankle mobility', 'Knee-to-wall ankle rock'],
    ['arm rotations', 'Arm circles'],
    ['melting heart', 'Puppy pose'],
  ])('puts the right one first for "%s"', (q, first) => {
    expect(names(q)[0]).toBe(first);
  });

  it.each([['dumbel curl', 'dumbbell curl'], ['tricpes', 'triceps'], ['sholder press', 'shoulder press'], ['deadlfit', 'deadlift'], ['sqaut', 'squat']])('reads the typo "%s" as "%s"', (typo, right) => {
    expect(names(typo)).toEqual(names(right));
  });

  it('takes a muscle and equipment together, in any order', () => {
    expect(names('chest dumbbells').slice(0, 3).sort()).toEqual(['Dumbbell bench press', 'Dumbbell fly', 'Incline dumbbell press']);
    expect(names('dumbbells chest').sort()).toEqual(names('chest dumbbells').sort());
    expect(names('exercises for my chest with dumbbells')).toEqual(names('chest dumbbells'));
    expect(names('glutes no equipment')).toContain('Glute bridge');
    expect(names('glutes no equipment')).not.toContain('Barbell hip thrust');
  });

  it('finds an exercise by its full name, first', () => {
    for (const e of EXERCISES) expect([e.name, names(e.name)[0]]).toEqual([e.name, e.name]);
  });

  it('finds results from the first letters on', () => {
    for (let n = 1; n <= 'deadlift'.length; n++) expect(names('deadlift'.slice(0, n))).toContain('Barbell deadlift');
  });

  it('says when it could only match some of the words', () => {
    expect(searchExercises(index, 'barbell zzzz')).toMatchObject({ close: true });
    expect(names('barbell zzzz').length).toBeGreaterThan(0);
    expect(names('xylophone')).toEqual([]);
  });

  it('answers pain only with back care, and only for the back', () => {
    const back = searchExercises(index, 'my back hurts');
    expect(back.backCare).toBe(true);
    expect(back.items.length).toBeGreaterThan(0);
    expect(back.items.every((e) => e.backCare)).toBe(true);
    expect(names('knee pain')).toEqual([]);
  });

  it('leaves out lifts that only need a squat rack when you type "squat"', () => {
    expect(names('squat')).toContain('Hack squat');
    expect(names('squat')).not.toContain('Barbell bench press');
  });

  it('finds your own exercises too', () => {
    const own = toExercise({ id: 'own', name: 'Zercher hold', bodyPart: 'glutes', load: 'barbell', perSide: false, notes: '', updatedAt: 0 } as Parameters<typeof toExercise>[0]);
    const mine = exerciseIndex([own, ...EXERCISES]);
    expect(searchExercises(mine, 'zercer').items).toEqual([own]);
    expect(searchExercises(mine, 'hamstrings').items).toContain(own);
  });
});

describe('equipment search', () => {
  it.each([['dumbel', 'dumbbells'], ['trx', 'suspension-straps'], ['swiss ball', 'exercise-ball'], ['hex bar', 'trap-bar'], ['cross trainer', 'elliptical'], ['rower', 'rowing-machine'], ['pullup bar', 'pull-up-bar'], ['skiping rope', 'jump-rope'], ['kettle bells', 'kettlebells'], ['prowler', 'sled'], ['glute drive', 'hip-thrust-machine'], ['pendulem squat', 'pendulum-squat']])('finds "%s"', (q, id) => {
    expect(searchEquipment(q).items[0]).toBe(id);
  });

  it('still finds whole groups', () => {
    expect(searchEquipment('cardio').items).toHaveLength(9);
    expect(searchEquipment('free weights').items).toEqual(expect.arrayContaining(['dumbbells', 'barbell', 'sandbag']));
    expect(searchEquipment('machines').items).toEqual(expect.arrayContaining(['leg-press', 'hip-abductor', 'cable']));
    expect(searchEquipment('bench').items.every((i) => i.includes('bench'))).toBe(true);
  });
});

it('lists face pulls under Back as well as Shoulders', () => {
  const under = (part: 'back' | 'shoulders') => EXERCISES.filter((e) => isUnder(e, part)).map((e) => e.id);
  expect(under('back')).toEqual(expect.arrayContaining(['face-pull', 'single-arm-lat-pulldown']));
  expect(under('shoulders')).toContain('face-pull');
  expect(under('shoulders')).not.toContain('single-arm-lat-pulldown');
});
