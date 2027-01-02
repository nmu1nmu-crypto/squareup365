import { useStore } from '@/lib/store';
import { merge, useAutoSync } from '@/lib/sync';
import type { Profile, Routine } from '@/lib/types';

type Row = { id?: string; data: object; synced_at?: string };
const mockTables: Record<string, Row[]> = {};
const mockReads: string[] = [];
const mockWrites: string[] = [];

// A small stand-in for the server: it keeps what is uploaded and gives back rows newer than the cursor.
jest.mock('@/lib/supabase', () => {
  let clock = 0;
  const from = (table: string) => {
    let after = '';
    const rows = () => (mockTables[table] ??= []);
    const query = {
      select: () => query,
      eq: () => query,
      order: () => query,
      limit: () => query,
      gt: (_: string, cursor: string) => {
        after = cursor;
        return query;
      },
      maybeSingle: async () => {
        mockReads.push(table);
        return { data: rows()[0] ?? null, error: null };
      },
      returns: async () => {
        mockReads.push(table);
        return { data: rows().filter((r) => r.synced_at! > after), error: null };
      },
      upsert: async (sent: Row | Row[]) => {
        mockWrites.push(table);
        for (const row of [sent].flat()) {
          mockTables[table] = [...rows().filter((r) => r.id !== row.id), { ...row, synced_at: String(++clock).padStart(6, '0') }];
        }
        return { error: null };
      },
    };
    return query;
  };
  return {
    supabase: {
      from,
      auth: {
        getSession: async () => ({ data: { session: { user: { id: 'me' } } } }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
      },
    },
  };
});
// Runs the hook without a screen.
jest.mock('react', () => ({ ...jest.requireActual('react'), useEffect: (run: () => void) => run() }));

const syncs = () => mockReads.filter((t) => t === 'entitlements').length;
const profile: Profile = { body: 'male', goal: 'muscle', daysPerWeek: 3, place: 'gym', theme: 'green', unit: 'kg', week: { days: Array(7).fill(null), madeAt: 1 }, updatedAt: 1 };
const routine: Routine = { id: 'r1', title: 'Legs', items: [], restSeconds: 90, updatedAt: 1 };

describe('automatic sync', () => {
  it('returns the same list when nothing is newer', () => {
    const local = [routine];
    expect(merge(local, [])).toBe(local);
    expect(merge(local, [{ ...routine }])).toBe(local);
    expect(merge(local, [{ ...routine, title: 'Arms', updatedAt: 2 }])[0].title).toBe('Arms');
  });

  it('stops once everything is saved, and runs again after an edit', async () => {
    jest.useFakeTimers({ now: 1_000_000 });
    useStore.setState({ hydrated: true, signedIn: true, backup: true, ownerId: 'me', profile, routines: [routine] });
    useAutoSync();
    await jest.advanceTimersByTimeAsync(20_000);
    const settled = syncs();
    await jest.advanceTimersByTimeAsync(5 * 60_000);
    expect(syncs()).toBe(settled);

    useStore.getState().updateRoutine('r1', { title: 'Leg day' });
    await jest.advanceTimersByTimeAsync(20_000);
    expect(syncs()).toBeGreaterThan(settled);
    expect(mockWrites).toContain('records');
    expect(mockTables.records.map((r) => (r.data as Routine).title)).toEqual(['Leg day']);

    const after = syncs();
    await jest.advanceTimersByTimeAsync(5 * 60_000);
    expect(syncs()).toBe(after);
    jest.useRealTimers();
  });
});
