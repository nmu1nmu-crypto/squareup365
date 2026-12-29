import { pairOf, READY_PAIRS, READY_WEEKS, type ReadyWeek } from '@/data/ready-weeks';
import { CATEGORIES, LEVELS, READY_ROUTINES, type ReadyRoutine } from '@/data/routines';

export type ReadyCard = ReadyRoutine | ReadyWeek;

/** Everything on Explore, by category, then level, with what suits all levels last. Each level's pairs and weeks follow its single routines. */
export const ON_EXPLORE: ReadyCard[] = CATEGORIES.flatMap((c) => [...LEVELS, null].flatMap((l) => [...READY_ROUTINES.filter((r) => !pairOf(r.id)), ...READY_PAIRS, ...READY_WEEKS].filter((r) => r.category === c.id && r.level === l)));
