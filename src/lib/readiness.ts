/** What Apple Health knows about recovery. Used on this device only: never stored, backed up or sent to the AI chat. */
export type Recovery = { asleep: { from: number; to: number }[]; resting: { at: number; bpm: number }[] };
export type Readiness = { easy: boolean; facts: string[] };

const HOUR = 3_600_000;
const dayOf = (t: number) => new Date(t).toDateString();
const median = (list: number[]) => {
  const s = [...list].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};
const spell = (ms: number) => {
  const min = Math.round(ms / 60_000);
  return `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`;
};

/** Time asleep for each day someone woke up on. A night runs from 6 pm to 6 pm, and sleep recorded by two devices counts once. */
export function nights(asleep: Recovery['asleep']): Map<string, number> {
  const out = new Map<string, number>();
  let end = 0;
  for (const s of [...asleep].sort((a, b) => a.from - b.from)) {
    const from = Math.max(s.from, end);
    if (s.to <= from) continue;
    end = s.to;
    const woke = new Date(s.to);
    if (woke.getHours() >= 18) woke.setDate(woke.getDate() + 1);
    const day = woke.toDateString();
    out.set(day, (out.get(day) ?? 0) + s.to - from);
  }
  return out;
}

/**
 * Whether today looks like a day to take it easier. Plain rules against the person's own usual:
 *  - sleep: 90 minutes under usual or less than 5 hours, or less than 6 hours when we don't know their usual yet
 *  - resting heart rate: 7 or more beats above usual
 * Null when Apple Health has nothing recent.
 */
export function readiness({ asleep, resting }: Recovery, now = Date.now()): Readiness | null {
  const facts: string[] = [];
  let easy = false;

  const all = nights(asleep);
  const last = all.get(dayOf(now)) ?? 0;
  // Under an hour is more likely a watch left on its charger than a night's sleep.
  if (last >= HOUR) {
    const before = [...all].filter(([day, ms]) => day !== dayOf(now) && new Date(day).getTime() < now && ms >= HOUR).map(([, ms]) => ms);
    const usual = before.length >= 5 ? median(before) : null;
    easy = usual === null ? last < 6 * HOUR : last < usual - 1.5 * HOUR || last < 5 * HOUR;
    facts.push(`${spell(last)} of sleep last night${usual === null ? '' : `, and your usual is ${spell(usual)}`}.`);
  }

  const readings = [...resting].sort((a, b) => a.at - b.at);
  const latest = readings.pop();
  if (latest && now - latest.at < 36 * HOUR) {
    const usual = readings.length >= 7 ? Math.round(median(readings.map((r) => r.bpm))) : null;
    const bpm = Math.round(latest.bpm);
    if (usual !== null && bpm >= usual + 7) easy = true;
    facts.push(`Resting heart rate ${bpm}${usual === null ? '' : `, and your usual is ${usual}`}.`);
  }
  return facts.length ? { easy, facts } : null;
}
