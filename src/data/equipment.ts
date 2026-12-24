/**
 * Everything people can say they train with, in the order the picker shows it. Exercises name these ids in `needs`.
 * Saved in profiles, so never rename an id. Each one has a picture at assets/equipment/<id>.webp.
 */
export const EQUIPMENT_GROUPS = [
  {
    title: 'Free weights',
    items: [
      { id: 'dumbbells', label: 'Dumbbells' },
      { id: 'barbell', label: 'Barbell' },
      { id: 'plates', label: 'Weight plates' },
      { id: 'kettlebells', label: 'Kettlebells' },
      { id: 'ez-bar', label: 'EZ curl bar' },
      { id: 'trap-bar', label: 'Trap bar' },
      { id: 'landmine', label: 'Landmine' },
      { id: 'medicine-ball', label: 'Medicine ball' },
      { id: 'sandbag', label: 'Sandbag' },
      { id: 'weighted-vest', label: 'Weighted vest' },
    ],
  },
  {
    title: 'Benches and racks',
    items: [
      { id: 'incline-bench', label: 'Adjustable bench' },
      { id: 'bench', label: 'Flat bench' },
      { id: 'decline-bench', label: 'Decline bench' },
      { id: 'preacher-bench', label: 'Preacher bench' },
      { id: 'back-extension-bench', label: 'Back extension bench' },
      { id: 'squat-rack', label: 'Squat rack' },
      { id: 'pull-up-bar', label: 'Pull-up bar' },
      { id: 'dip-bars', label: 'Dip bars' },
    ],
  },
  {
    title: 'Cables and upper body machines',
    items: [
      { id: 'cable', label: 'Cable machine' },
      { id: 'lat-pulldown', label: 'Lat pulldown' },
      { id: 'seated-row', label: 'Seated row' },
      { id: 'high-row', label: 'High row' },
      { id: 'low-row', label: 'Low row' },
      { id: 'pullover-machine', label: 'Pullover machine' },
      { id: 'chest-press', label: 'Chest press' },
      { id: 'incline-chest-press', label: 'Incline chest press' },
      { id: 'pec-fly', label: 'Pec fly' },
      { id: 'shoulder-press', label: 'Shoulder press' },
      { id: 'lateral-raise-machine', label: 'Lateral raise machine' },
      { id: 'assisted-pull-up', label: 'Assisted pull-up' },
      { id: 't-bar-row', label: 'T-bar row' },
      { id: 'smith-machine', label: 'Smith machine' },
      { id: 'biceps-curl', label: 'Biceps curl machine' },
      { id: 'triceps-machine', label: 'Triceps machine' },
      { id: 'ab-crunch', label: 'Ab crunch machine' },
      { id: 'lower-back', label: 'Lower back machine' },
    ],
  },
  {
    title: 'Leg machines',
    items: [
      { id: 'leg-press', label: 'Leg press' },
      { id: 'hack-squat', label: 'Hack squat' },
      { id: 'pendulum-squat', label: 'Pendulum squat' },
      { id: 'belt-squat', label: 'Belt squat' },
      { id: 'leg-extension', label: 'Leg extension' },
      { id: 'lying-leg-curl', label: 'Lying leg curl' },
      { id: 'seated-leg-curl', label: 'Seated leg curl' },
      { id: 'hip-abductor', label: 'Hip abductor' },
      { id: 'hip-adductor', label: 'Hip adductor' },
      { id: 'glute-kickback', label: 'Glute kickback' },
      { id: 'hip-thrust-machine', label: 'Hip thrust machine' },
      { id: 'standing-hip-thrust', label: 'Standing hip thrust' },
      { id: 'reverse-hyper', label: 'Reverse hyper' },
      { id: 'standing-calf-raise', label: 'Standing calf raise' },
      { id: 'seated-calf-raise', label: 'Seated calf raise' },
      { id: 'sled', label: 'Weight sled' },
    ],
  },
  {
    title: 'Cardio',
    items: [
      { id: 'treadmill', label: 'Treadmill' },
      { id: 'exercise-bike', label: 'Exercise bike' },
      { id: 'recumbent-bike', label: 'Recumbent bike' },
      { id: 'air-bike', label: 'Air bike' },
      { id: 'elliptical', label: 'Elliptical' },
      { id: 'rowing-machine', label: 'Rowing machine' },
      { id: 'stair-climber', label: 'Stair climber' },
      { id: 'ski-trainer', label: 'Ski trainer' },
      { id: 'jump-rope', label: 'Jump rope' },
    ],
  },
  {
    title: 'Home and small kit',
    items: [
      { id: 'mat', label: 'Exercise mat' },
      { id: 'chair', label: 'Sturdy chair' },
      { id: 'bands', label: 'Resistance bands' },
      { id: 'loop-bands', label: 'Loop bands' },
      { id: 'suspension-straps', label: 'Suspension straps' },
      { id: 'doorway-bar', label: 'Doorway bar' },
      { id: 'rings', label: 'Gymnastic rings' },
      { id: 'push-up-handles', label: 'Push-up handles' },
      { id: 'ab-wheel', label: 'Ab wheel' },
      { id: 'jump-box', label: 'Jump box' },
      { id: 'exercise-ball', label: 'Exercise ball' },
      { id: 'balance-trainer', label: 'Balance trainer' },
      { id: 'battle-ropes', label: 'Battle ropes' },
      { id: 'foam-roller', label: 'Foam roller' },
    ],
  },
] as const;

export type Kit = (typeof EQUIPMENT_GROUPS)[number]['items'][number]['id'];
export const EQUIPMENT: readonly { id: Kit; label: string }[] = EQUIPMENT_GROUPS.flatMap((g) => g.items as readonly { id: Kit; label: string }[]);
export const kitLabel = (id: Kit): string => EQUIPMENT.find((e) => e.id === id)?.label ?? id;

/** What a well-stocked gym usually has. Leaves out things people mostly own at home, and the rarer machines. */
const NOT_IN_MOST_GYMS: Kit[] = ['landmine', 'sandbag', 'weighted-vest', 'air-bike', 'ski-trainer', 'loop-bands', 'suspension-straps', 'doorway-bar', 'rings', 'push-up-handles', 'pullover-machine', 'pendulum-squat', 'belt-squat', 'standing-hip-thrust', 'reverse-hyper', 'sled'];
export const FULL_GYM: Kit[] = EQUIPMENT.map((e) => e.id).filter((id) => !NOT_IN_MOST_GYMS.includes(id));
