/** Kinds of movement people can ask us to leave out. It is a preference, so we never ask for a reason or a health condition. */
export const MOVEMENTS = [
  { value: 'jumping', label: 'Jumping and running', ids: ['box-jump', 'treadmill-run', 'high-knees', 'butt-kicks', 'squat-jump', 'burpee', 'skater', 'jump-rope', 'jumping-jack'] },
  { value: 'overhead', label: 'Pressing overhead', ids: ['landmine-press', 'shoulder-press', 'kettlebell-press', 'overhead-press', 'machine-shoulder-press', 'pike-push-up', 'arnold-press', 'overhead-extension'] },
  { value: 'hanging', label: 'Hanging and pull-ups', ids: ['pull-up', 'assisted-pull-up', 'chin-up', 'hanging-leg-raise'] },
  {
    value: 'squats',
    label: 'Squats and lunges',
    ids: ['back-squat', 'goblet-squat', 'split-squat', 'reverse-lunge', 'hack-squat', 'smith-squat', 'step-up', 'sandbag-squat', 'bodyweight-squat', 'front-squat', 'wall-sit', 'walking-lunge', 'smith-split-squat', 'pendulum-squat', 'belt-squat', 'bodyweight-lunge', 'sumo-squat', 'squat-jump', 'box-jump', 'burpee', 'worlds-greatest', 'deep-squat-hold'],
  },
  { value: 'hinging', label: 'Deadlifts and bent-over lifts', ids: ['bent-over-row', 't-bar-row', 'deadlift', 'romanian-deadlift', 'kettlebell-swing', 'trap-bar-deadlift', 'barbell-rdl', 'sumo-deadlift', 'hyperextension', 'lower-back-machine', 'reverse-fly'] },
  {
    value: 'hands',
    label: 'Weight on my hands',
    ids: ['push-up', 'knee-push-up', 'pike-push-up', 'close-grip-push-up', 'bench-dip', 'dips', 'floor-dip', 'burpee', 'ab-wheel-rollout', 'mountain-climber', 'plank-shoulder-tap', 'plank-to-push-up', 'bird-dog', 'donkey-kick', 'cat-cow', 'worlds-greatest', 'thread-the-needle'],
  },
  { value: 'twisting', label: 'Twisting', ids: ['russian-twist', 'bodyweight-russian-twist', 'bicycle-crunch', 'open-book', 'thread-the-needle', 'knee-rolls'] },
] as const satisfies { value: string; label: string; ids: string[] }[];

export type Movement = (typeof MOVEMENTS)[number]['value'];

export const isLeftOut = (exerciseId: string, leaveOut: readonly Movement[] = []): boolean => MOVEMENTS.some((m) => leaveOut.includes(m.value) && (m.ids as readonly string[]).includes(exerciseId));
