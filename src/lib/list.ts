/** Like Array.splice, but returns a changed copy. (toSpliced isn't in every version of the app's JavaScript engine.) */
export function splice<X>(list: X[], at: number, remove: number, ...add: X[]): X[] {
  const next = [...list];
  next.splice(at, remove, ...add);
  return next;
}
