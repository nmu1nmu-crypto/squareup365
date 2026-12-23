import type { RemoteFile } from '@/data/media';
import { save, savedUri } from '@/lib/files';
import { getFile, saveAll, upcoming } from '@/lib/offline-media';

jest.mock('@/lib/files', () => ({ save: jest.fn(), savedUri: jest.fn(), keepOnly: jest.fn() }));
const download = jest.mocked(save);
const kept = new Set<string>();
const file = (name: string): RemoteFile => ({ name, url: `https://x/${name}` });
beforeEach(() => {
  kept.clear();
  jest.mocked(savedUri).mockImplementation((f) => (kept.has(f.name) ? `file:///${f.name}` : null));
  download.mockReset().mockImplementation(async (f) => {
    kept.add(f.name);
    return `file:///${f.name}`;
  });
});

test('this workout is saved first, then the week, then other routines that still exist', () => {
  const items = (...ids: string[]) => ids.map((exerciseId) => ({ exerciseId, sets: 3, reps: 8 }));
  const state = {
    active: { exercises: [{ exerciseId: 'row' }] },
    profile: { week: { days: ['b', null], once: { '2026-12-23': { routineId: 'b', items: items('dip') } } } },
    routines: [{ id: 'a', items: items('curl', 'squat') }, { id: 'b', items: items('squat', 'row') }, { id: 'c', items: items('gone'), deletedAt: 5 }],
  };
  expect(upcoming(state as never)).toEqual(['row', 'dip', 'squat', 'curl']);
  expect(upcoming({ active: null, profile: null, routines: [] })).toEqual([]);
});

test('a file is downloaded once, even when two screens ask for it', async () => {
  expect(await Promise.all([getFile(file('a')), getFile(file('a'))])).toEqual(['file:///a', 'file:///a']);
  await getFile(file('a'));
  expect(download).toHaveBeenCalledTimes(1);
});

test('saving ahead stops when there is no signal, and carries on later', async () => {
  const files = Array.from({ length: 30 }, (_, i) => file(`f${i}`));
  const working = download.getMockImplementation()!;
  download.mockRejectedValue(new Error('offline'));
  await saveAll(files);
  expect(download.mock.calls.length).toBeLessThan(7);
  download.mockImplementation(working);
  await saveAll(files);
  expect(kept.size).toBe(30);
});

test('one missing file does not hold up the rest', async () => {
  const working = download.getMockImplementation()!;
  download.mockImplementation((f) => (f.name === 'f0' ? Promise.reject(new Error('404')) : working(f)));
  await saveAll(Array.from({ length: 10 }, (_, i) => file(`f${i}`)));
  expect(kept.size).toBe(9);
});
