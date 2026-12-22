// Asks Claude first. When the Claude credit or spend limit has run out, the same question goes to GLM through OpenRouter.
// No imports, so the tests can run it without Deno.

export const CLAUDE_MODEL = 'claude-haiku-5-5';
export const BACKUP_MODEL = 'z-ai/glm-5.3';
const OPENROUTER = 'https://openrouter.ai/api/v1/chat/completions';

type Send = (url: string, init: RequestInit) => Promise<Response>;
export type Turn = { role: 'user' | 'assistant'; content: string };
export type Ask = { system: string; messages: Turn[]; maxTokens: number; effort: 'low' | 'medium'; schema?: Record<string, unknown> };
export type Answer = { text: string; end: 'done' | 'refused' | 'cut'; by: 'claude' | 'glm' };

type ClaudeReply = { stop_reason: string | null; content: { type: string }[] };
/** The part of the Anthropic client this file uses. */
export type Claude = { messages: { create(body: ReturnType<typeof claudeBody>): PromiseLike<ClaudeReply> } };

const claudeBody = (ask: Ask) => ({
  model: CLAUDE_MODEL,
  max_tokens: ask.maxTokens,
  output_config: { effort: ask.effort, ...(ask.schema ? { format: { type: 'json_schema' as const, schema: ask.schema } } : {}) },
  system: ask.system,
  messages: ask.messages,
});

/**
 * True when Claude turned the request down because the money ran out, and not for any other reason.
 * An empty balance or a spend limit can arrive as a plain 400, so the wording is the only thing that tells it apart.
 */
export function outOfCredit(e: unknown): boolean {
  const { status, message } = (e ?? {}) as { status?: number; message?: string };
  if (status === 402) return true;
  return (status === 400 || status === 403 || status === 429) && /credit balance|spend(ing)?[ _](limit|cap)|enforced_spend_limit/i.test(message ?? '');
}

export async function answer(ask: Ask, claude: Claude | null, backupKey: string | undefined, send: Send = fetch): Promise<Answer> {
  if (claude) {
    try {
      const res = await claude.messages.create(claudeBody(ask));
      const text = res.content.flatMap((b) => (b.type === 'text' ? [(b as unknown as { text: string }).text] : [])).join('').trim();
      return { text, end: res.stop_reason === 'end_turn' ? 'done' : res.stop_reason === 'refusal' ? 'refused' : 'cut', by: 'claude' };
    } catch (e) {
      if (!backupKey || !outOfCredit(e)) throw e;
      console.warn('Claude credit or spend limit reached, using the backup model');
    }
  }
  if (!backupKey) throw new Error('No AI key is set');
  return askBackup(ask, backupKey, send);
}

async function askBackup(ask: Ask, key: string, send: Send): Promise<Answer> {
  const res = await send(OPENROUTER, {
    method: 'POST',
    signal: AbortSignal.timeout(100_000),
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: BACKUP_MODEL,
      max_tokens: ask.maxTokens,
      // GLM always reasons, and its default is the slowest setting.
      reasoning: { effort: 'low', exclude: true },
      // Only companies that don't keep or train on what people type.
      provider: { data_collection: 'deny', require_parameters: true },
      messages: [{ role: 'system', content: ask.system }, ...ask.messages],
      ...(ask.schema ? { response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema: ask.schema } } } : {}),
    }),
  });
  const body = await res.json().catch(() => null);
  const choice = body?.choices?.[0];
  const problem = body?.error ?? choice?.error;
  if (!res.ok || problem || !choice) throw Object.assign(new Error(`OpenRouter: ${problem?.message ?? 'no answer'}`), { status: problem?.code ?? res.status });
  let text = String(choice.message?.content ?? '').trim();
  if (ask.schema) text = text.replace(/^```(?:json)?\s*|\s*```$/g, '');
  return { text, end: choice.finish_reason === 'stop' ? 'done' : choice.finish_reason === 'content_filter' ? 'refused' : 'cut', by: 'glm' };
}
