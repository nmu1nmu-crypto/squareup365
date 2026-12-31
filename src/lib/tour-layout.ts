/** Where things go on the practice tour's dark layer. Points from the layer's top left. */
export type Box = { x: number; y: number; w: number; h: number };

const right = (b: Box) => b.x + b.w;
const bottom = (b: Box) => b.y + b.h;
export const grow = (b: Box, by: number): Box => ({ x: b.x - by, y: b.y - by, w: b.w + by * 2, h: b.h + by * 2 });
const overlap = (a: Box, b: Box): number => Math.max(0, Math.min(right(a), right(b)) - Math.max(a.x, b.x)) * Math.max(0, Math.min(bottom(a), bottom(b)) - Math.max(a.y, b.y));
export function around(list: Box[]): Box {
  const x = Math.min(...list.map((b) => b.x));
  const y = Math.min(...list.map((b) => b.y));
  return { x, y, w: Math.max(...list.map(right)) - x, h: Math.max(...list.map(bottom)) - y };
}

/** Lit boxes that touch become one, so no dark sliver is left where they meet. */
export function joinTouching(list: Box[]): Box[] {
  const out: Box[] = [];
  for (let box of list) {
    for (let i = out.findIndex((o) => overlap(o, box) > 0); i >= 0; i = out.findIndex((o) => overlap(o, box) > 0)) box = around([out.splice(i, 1)[0], box]);
    out.push(box);
  }
  return out;
}

/** Covers the whole window but for the holes, in plain boxes, because a view can't have a hole that lets taps through. */
export function coverAround(holes: Box[], w: number, h: number): Box[] {
  const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n));
  const ys = [...new Set([0, h, ...holes.flatMap((b) => [clamp(b.y, h), clamp(bottom(b), h)])])].sort((a, b) => a - b);
  const out: Box[] = [];
  for (let i = 0; i < ys.length - 1; i++) {
    const [y, to] = [ys[i], ys[i + 1]];
    let x = 0;
    for (const b of holes.filter((o) => o.y < to && bottom(o) > y).sort((a, c) => a.x - c.x)) {
      if (b.x > x) out.push({ x, y, w: b.x - x, h: to - y });
      x = Math.max(x, right(b));
    }
    if (x < w) out.push({ x, y, w: w - x, h: to - y });
  }
  return out;
}

export type Side = 'above' | 'below' | 'left' | 'right';
const GAP = 16;

/** Puts the bubble next to what to tap, or failing that next to the other lit boxes, covering none of them if there's any way to. `side` is null when it doesn't point at anything. */
export function placeBubble(size: { w: number; h: number }, lit: Box[], tap: Box | null, room: Box): { x: number; y: number; side: Side | null } {
  const fitX = (x: number) => Math.max(room.x, Math.min(right(room) - size.w, x));
  const fitY = (y: number) => Math.max(room.y, Math.min(bottom(room) - size.h, y));
  const middle = { x: fitX(room.x + (room.w - size.w) / 2), y: fitY(room.y + (room.h - size.h) / 2) };
  // With nothing to point at it stays low, so the top of the page can be seen.
  if (!lit.length) return { x: middle.x, y: fitY(bottom(room)), side: null };
  const beside = (b: Box): { x: number; y: number; side: Side }[] => {
    const x = fitX(b.x + (b.w - size.w) / 2);
    const y = fitY(b.y + (b.h - size.h) / 2);
    return [
      { x, y: bottom(b) + GAP, side: 'below' },
      { x, y: b.y - GAP - size.h, side: 'above' },
      { x: right(b) + GAP, y, side: 'right' },
      { x: b.x - GAP - size.w, y, side: 'left' },
    ];
  };
  const places = [
    ...(tap ? beside(tap) : []),
    ...[around(lit), ...lit].flatMap(beside).map((p) => ({ ...p, side: tap ? null : p.side })),
    { ...middle, side: null },
    { x: middle.x, y: room.y, side: null },
    { x: middle.x, y: fitY(bottom(room)), side: null },
  ].filter((p) => p.x >= room.x && p.y >= room.y && p.x + size.w <= right(room) + 0.5 && p.y + size.h <= bottom(room) + 0.5);
  const covers = (p: { x: number; y: number }) => lit.reduce((n, b) => n + overlap({ ...p, ...size }, b) * (b === tap ? 1000 : 1), 0);
  return places.reduce((best, p) => (covers(p) < covers(best) ? p : best), places[0] ?? { ...middle, side: null });
}
