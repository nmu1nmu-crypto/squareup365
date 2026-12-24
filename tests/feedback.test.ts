import { EXERCISES } from '@/data/exercises';
import { answer, canSend, dayOf, forgetFeedback, inOrder, loadAsked, loadOwner, loadSent, sendFeedback, useFeedback, type Asked } from '@/lib/feedback';
import { exerciseIndex, searchEquipment, searchExercises } from '@/lib/search';

const server = { calls: [] as [string, object | undefined][], reply: { data: null as unknown, error: null as object | null }, wait: null as Promise<void> | null };
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '1.0.0' } } }));
jest.mock('expo-device', () => ({ modelName: 'iPhone 17' }));
jest.mock('@/lib/supabase', () => {
  const reply = async () => {
    const now = server.reply;
    await server.wait;
    return now;
  };
  const query = { select: () => query, order: () => query, limit: reply };
  return { supabase: { from: () => query, rpc: (name: string, args?: object) => { server.calls.push([name, args]); return reply(); } } };
});

const request = (topic: string, status: Asked['status'] = 'sent'): Asked => ({ kind: 'exercise', topic, name: topic, people: 1, last_at: '2026-12-24T09:00:00Z', status, notes: [], app_version: null, device: null });
beforeEach(() => {
  Object.assign(server, { calls: [], reply: { data: null, error: null }, wait: null });
  forgetFeedback();
});

test('a request needs a name, and a message needs words', () => {
  expect(canSend('exercise', '  ', 'a note')).toBe(false);
  expect(canSend('exercise', '!?', '')).toBe(false);
  expect(canSend('equipment', 'Sled', '')).toBe(true);
  expect(canSend('exercise', '深蹲', '')).toBe(true);
  expect(canSend('app', 'Sled', ' ')).toBe(false);
  expect(canSend('app', '', 'Love it')).toBe(true);
});

test('the phone and version only go with messages about the app', async () => {
  await sendFeedback('exercise', ' Zercher squat ', ' ');
  await sendFeedback('app', 'left over', ' Love it ');
  expect(server.calls[0]).toEqual(['send_feedback', { kind: 'exercise', name: 'Zercher squat', note: null }]);
  expect(server.calls[1]).toEqual(['send_feedback', { kind: 'app', note: 'Love it', app_version: '1.0.0', device: 'iPhone 17' }]);
});

test('problems are explained in our words', async () => {
  server.reply = { data: null, error: { message: 'too many today', hint: 'limit' } };
  await expect(sendFeedback('exercise', 'Sled push', '')).rejects.toThrow('Try again tomorrow');
  server.reply = { data: null, error: { message: 'TypeError: Network request failed' } };
  await expect(sendFeedback('exercise', 'Sled push', '')).rejects.toThrow('Check your connection');
});

test('an answer that is still coming is not kept after signing out', async () => {
  let arrive = () => {};
  server.wait = new Promise((done) => { arrive = done; });
  server.reply = { data: true, error: null };
  const owner = loadOwner();
  server.reply = { data: [{ id: '1' }], error: null };
  const sent = loadSent();
  forgetFeedback();
  arrive();
  await Promise.all([owner, sent]);
  expect(useFeedback.getState()).toEqual({ sent: null, owner: false, asked: null });
});

test('answering changes the list only once the server has it', async () => {
  server.reply = { data: [request('zercher squat'), request('sissy squat')], error: null };
  await loadAsked();
  server.reply = { data: null, error: { message: 'no' } };
  await expect(answer(request('sissy squat'), 'added')).rejects.toThrow('Couldn’t save');
  expect(useFeedback.getState().asked!.map((a) => a.status)).toEqual(['sent', 'sent']);
  server.reply = { data: null, error: null };
  await answer(request('sissy squat'), 'added');
  expect(useFeedback.getState().asked!.map((a) => a.status)).toEqual(['sent', 'added']);
});

test('requests already dealt with go last', () => {
  expect(inOrder([request('a', 'added'), request('b'), request('c', 'declined'), request('d', 'making')]).map((a) => a.topic)).toEqual(['b', 'd', 'a', 'c']);
});

test('days read naturally', () => {
  const now = new Date(2027, 0, 1, 9).getTime();
  const on = (...d: [number, number, number, number]) => dayOf(new Date(...d).toISOString(), now);
  expect(on(2027, 0, 1, 0)).toBe('today');
  expect(on(2026, 11, 31, 23)).toBe('yesterday');
  expect(on(2026, 11, 20, 9)).toBe('20 Dec 2026');
});

test('searches say when we do not have something, but never offer to add pain', () => {
  const index = exerciseIndex(EXERCISES);
  expect(searchExercises(index, 'zercher squat').close).toBe(true);
  expect(searchExercises(index, 'bench press').close).toBe(false);
  // Set for any search about pain, which is how the list knows to stay quiet.
  expect(searchExercises(index, 'knee pain').backCare).toBeDefined();
  const sauna = searchEquipment('infrared sauna');
  expect(sauna.close || !sauna.items.length).toBe(true);
});
