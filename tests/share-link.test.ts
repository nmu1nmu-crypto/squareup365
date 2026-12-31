import { redirectSystemPath } from '@/app/+native-intent';
import { incomingFrom, takeLink, useIncoming } from '@/lib/incoming';
import { codeIn, listText, longLink, pack, readShared, shortLink, unpack } from '@/lib/share';
import { makeLink, openLink } from '@/lib/share-link';
import { useStore } from '@/lib/store';

const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...a: unknown[]) => mockRpc(...a), auth: { onAuthStateChange: jest.fn() } } }));

const routine = { title: 'Full body', restSeconds: 60, items: [{ exerciseId: 'leg-press', sets: 3, reps: 12 }, { exerciseId: 'plank', sets: 3, reps: 60 }] };
const packed = pack(routine, []);
const answers = (value: object) => {
  const p = Promise.resolve(value);
  return Object.assign(p, { abortSignal: () => p });
};
const link = () => useIncoming.getState().link;
beforeEach(() => {
  mockRpc.mockReset();
  useIncoming.setState({ link: null });
  useStore.setState({ signedIn: true });
});

describe('making a link', () => {
  it('is short when signed in', async () => {
    mockRpc.mockReturnValue(answers({ data: 'k7qm2xab', error: null }));
    expect(await makeLink(routine, [])).toBe('https://squareupgym.com/r/k7qm2xab');
    expect(mockRpc).toHaveBeenCalledWith('share_routine', { routine: packed });
  });
  it('carries the routine itself when signed out, offline or over the limit', async () => {
    mockRpc.mockReturnValue(answers({ data: null, error: { message: 'too many today' } }));
    expect(await makeLink(routine, [])).toBe(longLink(packed));
    mockRpc.mockImplementation(() => { throw new Error('offline'); });
    expect(await makeLink(routine, [])).toBe(longLink(packed));
    mockRpc.mockClear();
    useStore.setState({ signedIn: false });
    expect(readShared(await makeLink(routine, []))).toMatchObject(routine);
    expect(mockRpc).not.toHaveBeenCalled();
  });
  it('writes the list with the link last', () => {
    expect(listText(routine, shortLink('k7qm2xab'))).toBe('Full body\nLeg press: 3 × 12\nPlank: 3 × 1 min\n\nAdd it to squareUpGym:\nhttps://squareupgym.com/r/k7qm2xab');
  });
});

describe('opening a link', () => {
  it('finds the code in an address or a message', () => {
    for (const x of ['https://squareupgym.com/r/k7qm2xab', 'squareup365://r/k7qm2xab', '/r/k7qm2xab?utm=1', `hi\n${listText(routine, shortLink('k7qm2xab'))}\nbye`]) expect(codeIn(x)).toBe('k7qm2xab');
    for (const x of ['https://squareupgym.com/r/', '/r/k7qm2xabc', '/r/K7QM2XAB', '/or/k7qm2xab', 'k7qm2xab']) expect(codeIn(x)).toBeNull();
  });
  it('goes to Routines and keeps the routine waiting', () => {
    expect(redirectSystemPath({ path: 'https://squareupgym.com/r/k7qm2xab', initial: true })).toBe('/routines');
    expect(link()).toEqual({ code: 'k7qm2xab' });
    expect(takeLink(longLink(packed))).toBe('/routines');
    expect(link()).toMatchObject({ shared: routine });
    expect(takeLink(longLink(packed).replace('https://squareupgym.com/r/', 'squareup365://shared'))).toBe('/routines');
    expect(link()).toMatchObject({ shared: routine });
    expect(takeLink('https://squareupgym.com/r/nope')).toBe('/routines');
    expect(link()).toEqual({ bad: true });
  });
  it('leaves other links alone', () => {
    for (const path of ['/', '/routine/abc', 'squareup365://routines', '/ready/full-body', '/shared', '/exercise/push-up']) expect(redirectSystemPath({ path, initial: false })).toBe(path);
    expect(link()).toBeNull();
    expect(incomingFrom('hello')).toBeNull();
  });
  it('tells a missing routine from no connection', async () => {
    mockRpc.mockReturnValue(answers({ data: packed, error: null }));
    expect(await openLink('k7qm2xab')).toMatchObject({ ...routine, missing: 0 });
    mockRpc.mockReturnValue(answers({ data: null, error: null }));
    expect(await openLink('k7qm2xab')).toBeNull();
    mockRpc.mockReturnValue(answers({ data: null, error: { message: 'Network request failed' } }));
    await expect(openLink('k7qm2xab')).rejects.toBeTruthy();
  });
  it('says when this version lacks an exercise', () => {
    expect(unpack({ ...packed, i: [...packed.i, ['from-the-future', 3, 10]] })).toMatchObject({ items: routine.items, missing: 1 });
  });
});
