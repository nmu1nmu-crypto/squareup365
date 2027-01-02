import { EQUIPMENT_GROUPS, kitLabel, type Kit } from '@/data/equipment';
import { BODY_PART_LABEL, type BodyPart, type Effort, type Exercise } from '@/data/exercises';
import { noEquipment } from './setup';

/**
 * Search that forgives typos and knows gym nicknames. It runs on the phone, so it works offline and as you type.
 * Every word has to match something. Spelling is only guessed at when a word matches nothing as typed.
 */

// ---------------------------------------------------------------- nicknames, add new ones here
// "upperbody" also catches "upper body", without letting "upper" and "body" match on their own.

const PART_WORDS: Record<BodyPart, string> = {
  chest: 'pecs pectorals upperbody',
  back: 'upperbody',
  shoulders: 'delts deltoids upperbody',
  biceps: 'arms upperbody',
  triceps: 'arms upperbody',
  quads: 'legs thighs quadriceps lowerbody',
  glutes: 'legs lowerbody',
  calves: 'legs lowerbody',
  core: 'abs abdominals stomach tummy belly midsection',
};

const MUSCLE_WORDS: Record<string, string> = {
  Hamstrings: 'hammies',
  Glutes: 'bum butt booty bottom',
  Abs: 'abdominals stomach six pack',
  'Lower abs': 'abdominals stomach six pack',
  Obliques: 'waist sides',
  Lats: 'latissimus wings',
  'Upper traps': 'trapezius neck',
  'Mid back': 'rhomboids posture',
  'Lower back': 'lumbar',
  'Outer hips': 'abductors',
  'Inner thighs': 'adductors groin',
  Forearms: 'grip wrists',
};

const KIT_WORDS: Partial<Record<Kit, string>> = {
  dumbbells: 'db hand weights',
  barbell: 'bb olympic bar',
  plates: 'discs bumper',
  kettlebells: 'kb',
  'ez-bar': 'easy bar preacher bar',
  'trap-bar': 'hex bar',
  'medicine-ball': 'med ball slam ball wall ball',
  'weighted-vest': 'weight jacket',
  'incline-bench': 'incline',
  'back-extension-bench': 'hyperextension roman chair',
  'squat-rack': 'power rack cage squat stand',
  'pull-up-bar': 'chin up bar',
  'dip-bars': 'dip station parallel bars',
  cable: 'pulley crossover functional trainer',
  'pec-fly': 'pec deck butterfly',
  'lat-pulldown': 'pull down',
  't-bar-row': 'tbar',
  'high-row': 'plate loaded',
  'low-row': 'plate loaded',
  'incline-chest-press': 'upper chest plate loaded',
  'lateral-raise-machine': 'side raise shoulder',
  'smith-machine': 'guided bar',
  'pendulum-squat': 'plate loaded',
  'belt-squat': 'hip belt squat',
  'hip-thrust-machine': 'glute drive glute bridge booty builder',
  'standing-hip-thrust': 'glute drive booty builder',
  'reverse-hyper': 'reverse hyperextension',
  sled: 'prowler push sled drag',
  'hip-abductor': 'outer thigh',
  'hip-adductor': 'inner thigh',
  treadmill: 'running machine',
  'exercise-bike': 'stationary spin cycle cycling',
  'recumbent-bike': 'cycle cycling',
  'air-bike': 'fan assault cycle cycling',
  elliptical: 'cross trainer',
  'rowing-machine': 'rower erg ergometer',
  'stair-climber': 'stairmaster step machine stepper',
  'ski-trainer': 'skierg erg',
  'jump-rope': 'skipping',
  mat: 'yoga',
  bands: 'elastic',
  'loop-bands': 'mini booty hip elastic',
  'suspension-straps': 'trx',
  'doorway-bar': 'pull up bar chin up bar',
  'push-up-handles': 'press up',
  'ab-wheel': 'roller',
  'jump-box': 'plyo plyometric step',
  'exercise-ball': 'swiss gym yoga stability',
  'balance-trainer': 'bosu',
  'foam-roller': 'massage',
};

/** Big moves that work most of you, for "full body". */
const FULL_BODY = new Set(['deadlift', 'trap-bar-deadlift', 'sumo-deadlift', 'kettlebell-swing', 'back-squat', 'front-squat', 'farmers-carry', 'rowing-machine', 'ski-trainer', 'battle-ropes', 'mountain-climber', 'worlds-greatest']);

/** Other names for one exercise. */
const EXERCISE_WORDS: Record<string, string> = {
  'push-up': 'press up',
  'knee-push-up': 'press up easier',
  'pike-push-up': 'press up',
  'dumbbell-fly': 'flye',
  'pec-fly': 'pec deck butterfly flye',
  'cable-fly': 'crossover flye',
  'reverse-fly': 'flye rear delt raise',
  'chest-supported-fly': 'flye',
  'lat-pulldown': 'pull down',
  'single-arm-lat-pulldown': 'one arm pull down unilateral',
  'pull-up': 'chins',
  'strap-row': 'inverted row trx',
  'y-raise': 'prone',
  'one-arm-row': 'single arm',
  'kettlebell-press': 'single arm',
  'lateral-raise': 'side raise',
  'cable-lateral-raise': 'side raise',
  'front-raise': 'forward raise anterior db',
  'band-front-raise': 'forward raise anterior',
  'cable-front-raise': 'forward raise anterior single arm',
  'plate-front-raise': 'forward raise anterior steering wheel',
  'overhead-press': 'ohp military press standing shoulder press',
  'shoulder-press': 'overhead press',
  'machine-shoulder-press': 'overhead press',
  'arnold-press': 'overhead shoulder press',
  'overhead-extension': 'triceps extension french press',
  'triceps-pushdown': 'push down press down rope',
  'skull-crusher': 'lying triceps extension french press',
  dips: 'parallel bar dip',
  'close-grip-bench': 'cgbp',
  'split-squat': 'bss lunge rear foot elevated',
  'reverse-lunge': 'backward',
  'goblet-squat': 'dumbbell squat',
  'bodyweight-squat': 'air squat',
  'treadmill-run': 'running jogging walking',
  deadlift: 'dl conventional',
  'romanian-deadlift': 'rdl stiff leg',
  'barbell-rdl': 'rdl stiff leg',
  'hip-thrust': 'bridge',
  'leg-curl': 'hamstring curl',
  'seated-leg-curl': 'hamstring curl',
  'side-leg-raise': 'clamshell hip abduction',
  'band-walk': 'crab walk monster walk lateral',
  hyperextension: 'hyperextension roman chair',
  crunch: 'sit up',
  'curl-up': 'sit up',
  'bicycle-crunch': 'sit up',
  'farmers-carry': 'farmers walk loaded carry',
  'ab-wheel-rollout': 'roll out',
  'hanging-leg-raise': 'knee raise',
  'hip-flexor-stretch': 'psoas',
  'figure-four': 'piriformis pigeon',
  'hip-switch': 'ninety ninety hip rotation shin box windscreen wipers',
  'adductor-rock-back': 'groin frog rocker',
  'hip-circles': 'fire hydrant circles cars rotation',
  'deep-squat-hold': 'malasana asian garland yogi squat',
  'butterfly-stretch': 'groin bound angle cobbler',
  'pigeon-stretch': 'pigeon pose piriformis',
  'arm-circles': 'arm rotations windmill',
  'shoulder-circles': 'cars rotation controlled articular rolls',
  'wall-slide': 'wall angels scapula shoulder blade overhead',
  'thread-the-needle': 'thoracic twist rotation upper back',
  'sleeper-stretch': 'internal rotation rotator cuff',
  'puppy-pose': 'extended puppy melting heart yoga overhead',
  'ankle-circles': 'ankle rolls rotations',
  'ankle-rock': 'dorsiflexion knee over toe ankle mobility',
  'bent-knee-calf-stretch': 'soleus achilles',
  'cat-cow': 'cat camel',
  'jump-rope': 'skipping',
  'smith-split-squat': 'lunge static',
  'pendulum-squat': 'pendulum',
  'belt-squat': 'hip belt',
  'sled-push': 'prowler',
  'sled-pull': 'prowler sled drag backwards walk',
  'machine-lateral-raise': 'side raise',
  'machine-incline-press': 'upper chest hammer strength',
  'machine-high-row': 'hammer strength iso lateral',
  'machine-low-row': 'hammer strength iso lateral',
  'machine-pullover': 'pull over nautilus',
  'hip-thrust-machine': 'glute drive glute bridge booty builder',
  'smith-hip-thrust': 'glute bridge',
  'standing-hip-thrust': 'glute drive booty builder',
  'reverse-hyper': 'reverse hyperextension',
  'jumping-jack': 'star jumps side straddle hop',
  'high-knees': 'running on the spot jog in place',
  'butt-kicks': 'bum kicks heel flicks butt kickers jog in place',
  'plank-shoulder-tap': 'plank taps',
  'bodyweight-lunge': 'forward lunge lunges without weights',
  'bodyweight-russian-twist': 'russian twist without weights',
  'floor-dip': 'tricep dips crab dip',
  'close-grip-push-up': 'diamond press up narrow triceps',
  'sumo-squat': 'plie wide stance',
  'squat-jump': 'jump squats jumping',
  burpee: 'squat thrust',
  skater: 'ice skater jumps speed lateral bound hop',
  'donkey-kick': 'quadruped kickback bent knee',
  'glute-bridge-march': 'marching hip bridge',
  'full-side-plank': 'side bridge straight legs feet stacked',
  'bear-plank': 'bear hold hover crawl knee plank',
  'plank-to-push-up': 'up down plank commando walk up press up',
  'hollow-hold': 'hollow body banana boat',
};

/** Words that say nothing about what you want. Ignored unless they are all you typed. */
const FILLER = new Set('a an the my me i some any for with and or to of in on at using use do can good best great exercise workout session day move train work want need'.split(' ').map(stem));
const PAIN = new Set('pain painful ache aching sore hurt hurting injury injured sciatica'.split(' ').map(stem));

// ---------------------------------------------------------------- words

function stem(w: string): string {
  if (w === 'calves') return 'calf';
  if (w === 'flyes' || w === 'flye') return 'fly';
  if (/(ss|ch|sh|x)es$/.test(w)) return w.slice(0, -2);
  if (/.{2}ies$/.test(w)) return `${w.slice(0, -3)}y`;
  if (w.length > 2 && /[^su]s$/.test(w)) return w.slice(0, -1);
  if (w.length >= 7 && w.endsWith('ing')) return w.slice(0, -3).replace(/([bdgmnprt])\1$/, '$1');
  return w;
}

function wordsOf(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’‘`]/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map(stem);
}

/**
 * Letters that differ between two words, with a swapped pair counted once. With `start`, the typed word may be the
 * beginning of a longer one.
 */
function typos(typed: string, word: string, start: boolean): number {
  let before: number[] = [];
  let row = Array.from({ length: word.length + 1 }, (_, i) => i);
  for (let i = 1; i <= typed.length; i++) {
    const next = [i];
    for (let j = 1; j <= word.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (typed[i - 1] === word[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && typed[i - 1] === word[j - 2] && typed[i - 2] === word[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1);
    }
    before = row;
    row = next;
  }
  return start ? Math.min(...row) : row[word.length];
}

// ---------------------------------------------------------------- the engine

type Entry<T> = { item: T; name: string; texts: [string, number][]; words: Map<string, number> };
export type Index<T> = { entries: Entry<T>[]; vocabulary: Set<string>; whole: Set<string> };
/** `close` means nothing had every word, so these only match some of them. */
export type Found<T> = { items: T[]; close: boolean };

/** `fields` are texts with how much a match in them counts. The first is the name. */
export function makeIndex<T>(items: T[], fields: (item: T) => [string, number][]): Index<T> {
  const vocabulary = new Set<string>();
  const whole = new Set<string>();
  const entries = items.map((item) => {
    const words = new Map<string, number>();
    const add = (w: string, weight: number) => {
      vocabulary.add(w);
      if ((words.get(w) ?? 0) < weight) words.set(w, weight);
    };
    const texts: [string, number][] = [];
    for (const [text, weight] of fields(item)) {
      const list = wordsOf(text);
      texts.push([` ${list.join(' ')}`, weight]);
      list.forEach((w, i) => {
        add(w, weight);
        whole.add(w);
        // "push-up" is also found as "pushup".
        if (i) add(list[i - 1] + w, weight);
      });
    }
    return { item, name: texts[0][0].slice(1), texts, words };
  });
  return { entries, vocabulary, whole };
}

/** The words in the index that one typed word could mean, with how sure we are of each. */
function meanings(typed: string, last: boolean, vocabulary: Set<string>): Map<string, number> {
  const out = new Map<string, number>();
  const exact = vocabulary.has(typed);
  if (exact) out.set(typed, 1);
  // A finished word means itself: "up" isn't the start of "upper". The last one may still be being typed.
  if (!exact || (last && typed.length > 2)) {
    for (const w of vocabulary) if (w !== typed && w.startsWith(typed) && (last || typed.length > 2)) out.set(w, 0.7);
  }
  if (!out.size && typed.length > 2) for (const w of vocabulary) if (w.includes(typed)) out.set(w, 0.3);
  if (out.size || typed.length < 4) return out;
  const limit = typed.length < 6 ? 1 : 2;
  for (const start of typed.length > 4 ? [false, true] : [false]) {
    let best = limit;
    for (const w of vocabulary) {
      // People nearly always get the first letter right, unless they swapped the first two.
      const plausible = w.length > 2 && (w[0] === typed[0] || (w[0] === typed[1] && w[1] === typed[0]));
      const n = plausible ? typos(typed, w, start) : Infinity;
      if (n > best) continue;
      if (n < best) out.clear();
      best = n;
      out.set(w, 0.5);
    }
    if (out.size) break;
  }
  return out;
}

function typedWords(query: string, whole: Set<string>): string[] {
  const all = wordsOf(query);
  const useful = all.filter((w) => !FILLER.has(w));
  const out: string[] = [];
  for (const w of useful.length ? useful : all) {
    // "kettle bell" is one word here.
    const joined = out.length ? out[out.length - 1] + w : '';
    if (whole.has(joined)) out[out.length - 1] = joined;
    else out.push(w);
  }
  return out;
}

function rank<T>(index: Index<T>, typed: string[], full: string): { item: T; score: number; hits: number }[] {
  const wanted = typed.map((w, i) => meanings(w, i === typed.length - 1, index.vocabulary));
  // A typo with one possible reading counts as that word when looking for words side by side.
  const phrase = typed.map((w, i) => (wanted[i].size === 1 && !index.vocabulary.has(w) ? [...wanted[i].keys()][0] : w)).join(' ');
  return index.entries
    .map(({ item, name, texts, words }) => {
      let score = 0;
      let hits = 0;
      for (const options of wanted) {
        let best = 0;
        for (const [w, sure] of options) best = Math.max(best, sure * (words.get(w) ?? 0));
        if (best) hits++;
        score += best;
      }
      if (name === phrase || name === full) score += 20;
      // Halfway through a word, names that begin that way are the likeliest.
      else if (!index.vocabulary.has(phrase) && name.startsWith(phrase)) score += 1.5;
      // Words side by side, as in "lower back", beat the same words in different places.
      if (typed.length > 1) score += Math.max(0, ...texts.filter(([text]) => text.includes(` ${phrase}`)).map(([, weight]) => weight));
      return { item, score, hits };
    })
    .filter((r) => r.hits)
    // Sorting keeps the usual order between equals.
    .sort((a, b) => b.hits - a.hits || b.score - a.score);
}

function find<T>(index: Index<T>, typed: string[], query: string): Found<T> & { scores: number[] } {
  const ranked = rank(index, typed, wordsOf(query).join(' '));
  const most = ranked[0]?.hits ?? 0;
  const kept = ranked.filter((r) => r.hits === most);
  return { items: kept.map((r) => r.item), scores: kept.map((r) => r.score), close: most < typed.length };
}

// ---------------------------------------------------------------- exercises

const EFFORT: Record<Effort, number> = { main: 9, strong: 5, light: 3 };

/** A bench press needs a squat rack, but nobody typing "squat" wants one. */
const kitWords = (k: Kit) => (k === 'squat-rack' ? 'rack power cage' : `${kitLabel(k)} ${KIT_WORDS[k] ?? ''}`);

export const exerciseIndex = (list: Exercise[]): Index<Exercise> =>
  makeIndex(list, (e) => [
    [e.name, 8],
    [EXERCISE_WORDS[e.id] ?? '', 7.5],
    // "Glutes & hamstrings" covers hip machines that don't train hamstrings. The muscles below say which do.
    [e.bodyPart === 'glutes' && !e.custom ? 'Glutes' : BODY_PART_LABEL[e.bodyPart], 10],
    [PART_WORDS[e.bodyPart], 8.5],
    [FULL_BODY.has(e.id) ? 'fullbody whole body total body' : '', 7],
    // Part of a muscle's name ("back" in "Lower back") counts less than all of it.
    ...e.muscles.flatMap((m): [string, number][] => [[m.name, m.name.includes(' ') ? EFFORT[m.effort] * 0.7 : EFFORT[m.effort]], [MUSCLE_WORDS[m.name] ?? '', EFFORT[m.effort]]]),
    [e.equipment, 6],
    ...e.needs.flatMap((any) => any.map((k, i): [string, number] => [i ? kitLabel(k) : kitWords(k), i ? 4 : 5])),
    [noEquipment(e) ? 'no equipment without kit weights bodyweight home' : '', 5],
    [e.timed === 'cardio' ? 'cardio' : '', 9],
    [e.stretch ? `stretch mobility yoga ${e.stretch === 'before' ? 'warm up' : 'cool down'}` : '', 7],
    [e.backCare ? 'back care' : '', 7],
  ]);

/** Best match first. `backCare` is set when someone says their back hurts, so the advice can be shown with the results. */
export function searchExercises(index: Index<Exercise>, query: string): Found<Exercise> & { backCare?: boolean } {
  const typed = typedWords(query, index.whole);
  if (!typed.length) return { items: index.entries.map((e) => e.item), close: false };
  if (typed.some((w) => PAIN.has(w))) {
    // Never offer ordinary exercises for something that hurts. Back care is the only section written for that.
    const back = typed.includes('back') || typed.includes('sciatica');
    return { items: back ? index.entries.map((e) => e.item).filter((e) => e.backCare) : [], close: false, backCare: back };
  }
  const { items, close } = find(index, typed, query);
  return { items, close };
}

// ---------------------------------------------------------------- equipment

const EQUIPMENT_INDEX = makeIndex(
  EQUIPMENT_GROUPS.flatMap((g) => g.items.map((i) => ({ id: i.id as Kit, label: i.label as string, group: g.title as string }))),
  (i) => [[i.label, 8], [KIT_WORDS[i.id] ?? '', 7], [i.group, 2], [i.group.includes('machines') ? 'machine' : '', 5]],
);

export function searchEquipment(query: string): Found<Kit> {
  const typed = typedWords(query, EQUIPMENT_INDEX.whole);
  if (!typed.length) return { items: EQUIPMENT_INDEX.entries.map((e) => e.item.id), close: false };
  const { items, scores, close } = find(EQUIPMENT_INDEX, typed, query);
  // "bench" means the benches, not everything under "Benches and racks".
  return { items: items.filter((_, i) => scores[i] >= scores[0] * 0.3).map((i) => i.id), close };
}
