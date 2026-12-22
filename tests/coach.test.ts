import { answer, outOfCredit, type Ask, type Claude } from '../supabase/functions/coach/ai';

const ask: Ask = { system: 'S', messages: [{ role: 'user', content: 'hi' }], maxTokens: 100, effort: 'low' };
const claudeSays = (text: string): Claude => ({ messages: { create: async () => ({ stop_reason: 'end_turn', content: [{ type: 'thinking' }, { type: 'text', text } as { type: string }] }) } });
const claudeFails = (status: number, message: string): Claude => ({ messages: { create: async () => { throw Object.assign(new Error(message), { status }); } } });
const glm = (content: string, extra: object = {}) => jest.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content }, ...extra }] })));
const EMPTY = 'Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.';

beforeAll(() => { jest.spyOn(console, 'warn').mockImplementation(() => {}); });

describe('GymPal chat', () => {
  it('uses Claude and leaves the backup alone while there is credit', async () => {
    const send = glm('no');
    expect(await answer(ask, claudeSays('yes'), 'key', send)).toEqual({ text: 'yes', end: 'done', by: 'claude' });
    expect(send).not.toHaveBeenCalled();
  });
  it.each([[400, EMPTY], [402, 'billing'], [400, 'You have reached your workspace spend limit.'], [429, '{"error_code":"enforced_spend_limit_reached"}']])('moves to GLM when the money runs out (%s %s)', async (status, message) => {
    const send = glm('from glm');
    expect(await answer(ask, claudeFails(status, message), 'key', send)).toEqual({ text: 'from glm', end: 'done', by: 'glm' });
    const body = JSON.parse(String(send.mock.calls[0][1].body));
    expect(body).toMatchObject({ model: 'z-ai/glm-5.3', provider: { data_collection: 'deny' }, messages: [{ role: 'system', content: 'S' }, { role: 'user', content: 'hi' }] });
  });
  it.each([[400, 'messages: too long'], [401, 'invalid x-api-key'], [429, 'rate limit'], [529, 'overloaded']])('does not move for other problems (%s %s)', async (status, message) => {
    const send = glm('no');
    await expect(answer(ask, claudeFails(status, message), 'key', send)).rejects.toThrow(message);
    expect(send).not.toHaveBeenCalled();
    expect(outOfCredit(Object.assign(new Error(message), { status }))).toBe(false);
  });
  it('reports the empty balance when there is no backup key', async () => {
    await expect(answer(ask, claudeFails(400, EMPTY), undefined)).rejects.toThrow('credit balance');
  });
  it('unwraps a plan and spots a cut-off or failed backup answer', async () => {
    const plan = { ...ask, schema: { type: 'object' } };
    expect((await answer(plan, null, 'key', glm('```json\n{"a":1}\n```'))).text).toBe('{"a":1}');
    expect((await answer(plan, null, 'key', glm('{', { finish_reason: 'length' }))).end).toBe('cut');
    await expect(answer(ask, null, 'key', async () => new Response('{"error":{"code":402,"message":"no credits"}}', { status: 402 }))).rejects.toMatchObject({ status: 402 });
  });
});
