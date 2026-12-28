// GymPal's chat and plan writer. The AI keys live only here, never in the app.
// Secrets: ANTHROPIC_API_KEY, and OPENROUTER_API_KEY for when the Claude credit runs out. SUPABASE_URL and SUPABASE_ANON_KEY are provided by Supabase.
import Anthropic from 'npm:@anthropic-ai/sdk@1';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { answer, type Turn } from './ai.ts';
import { CHAT, PLAN, REVIEW } from './prompts.ts';
import { redact } from './redact.ts';

const DAILY_LIMIT = 40;
const MAX_CONTEXT_CHARS = 40_000;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const fail = (status: number, message: string) => json({ message }, status);

const PLAN_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['sessions'],
  properties: {
    sessions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'note', 'items'],
        properties: {
          title: { type: 'string' },
          note: { type: 'string' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['exerciseId', 'sets', 'reps'],
              properties: { exerciseId: { type: 'string' }, sets: { type: 'integer' }, reps: { type: 'integer' } },
            },
          },
        },
      },
    },
  },
};

const REVIEW_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['summary', 'good', 'changes', 'habits', 'ask'],
  properties: {
    summary: { type: 'string' },
    good: { type: 'array', items: { type: 'string' } },
    changes: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        // Every field is always there, because the backup model insists on it. Unused ones are "" or 0.
        required: ['routine', 'kind', 'exerciseId', 'toId', 'sets', 'reps', 'restSeconds', 'why'],
        properties: {
          routine: { type: 'integer' },
          kind: { type: 'string', enum: ['swap', 'add', 'remove', 'dose', 'rest'] },
          exerciseId: { type: 'string' },
          toId: { type: 'string' },
          sets: { type: 'integer' },
          reps: { type: 'integer' },
          restSeconds: { type: 'integer' },
          why: { type: 'string' },
        },
      },
    },
    habits: { type: 'array', items: { type: 'string' } },
    ask: { type: 'string' },
  },
};

/** Keeps only well-formed turns that start and end with the user. */
function cleanMessages(raw: unknown): Turn[] | null {
  if (!Array.isArray(raw)) return null;
  const turns = raw.slice(-12).filter((m) => (m?.role === 'user' || m?.role === 'assistant') && typeof m.content === 'string' && m.content.trim() && m.content.length <= 4000);
  while (turns.length && turns[0].role !== 'user') turns.shift();
  if (!turns.length || turns[turns.length - 1].role !== 'user') return null;
  return turns.map((m) => ({ role: m.role, content: m.role === 'user' ? redact(m.content).text : m.content }));
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return fail(405, 'Use POST.');

  const authorization = req.headers.get('Authorization') ?? '';
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: authorization } } });
  const { data: auth } = await db.auth.getUser(authorization.replace(/^Bearer /i, ''));
  if (!auth.user) return fail(401, 'Sign in to chat with GymPal.');

  const claudeKey = Deno.env.get('ANTHROPIC_API_KEY');
  const backupKey = Deno.env.get('OPENROUTER_API_KEY');
  if (!claudeKey && !backupKey) return fail(503, 'GymPal chat isn’t switched on yet.');

  const body = await req.json().catch(() => null);
  // The app has already done this. Once more here covers older versions and anything that slipped through.
  if (typeof body?.context?.aim?.words === 'string') body.context.aim.words = redact(body.context.aim.words.slice(0, 300)).text;
  const context = JSON.stringify(body?.context ?? null);
  if (!body?.context || context.length > MAX_CONTEXT_CHARS) return fail(400, 'That request couldn’t be read.');
  const messages = body.action === 'chat' ? cleanMessages(body.messages) : null;
  if (body.action !== 'plan' && body.action !== 'review' && !messages) return fail(400, 'That request couldn’t be read.');

  const { data: used, error } = await db.rpc('bump_coach_usage');
  if (error) return fail(500, 'GymPal is having trouble. Try again soon.');
  if (used > DAILY_LIMIT) return fail(429, 'You’ve reached today’s GymPal limit. It resets tomorrow.');

  try {
    const claude = claudeKey ? new Anthropic({ apiKey: claudeKey, timeout: 60_000, maxRetries: 1 }) : null;
    const data = `<training_data>${context}</training_data>`;
    if (messages) {
      const res = await answer({ system: `${CHAT}\n\n${data}`, messages, maxTokens: 8000, effort: 'low' }, claude, backupKey);
      console.log('GymPal chat answered by', res.by, res.end);
      if (res.end === 'refused') return json({ reply: 'I can’t help with that one. Ask me about your training, recovery or plan.' });
      if (!res.text) return fail(502, 'GymPal couldn’t finish that answer. Try again.');
      return json({ reply: res.text });
    }
    const review = body.action === 'review';
    const res = await answer(
      { system: review ? REVIEW : PLAN, messages: [{ role: 'user', content: `${data}\n\n${review ? 'Review my routines for this goal.' : 'Write my next week.'}` }], maxTokens: 16000, effort: 'medium', schema: review ? REVIEW_SCHEMA : PLAN_SCHEMA },
      claude,
      backupKey,
    );
    console.log(review ? 'Ask AI answered by' : 'GymPal plan written by', res.by, res.end);
    if (res.end === 'refused') return fail(422, 'That goal is outside what we can help with. Try wording it as a training goal.');
    if (res.end !== 'done') return fail(502, 'GymPal couldn’t finish that. Try again.');
    // The app checks this again against its library, equipment and volume limits before using it.
    return json(JSON.parse(res.text));
  } catch (e) {
    const status = (e as { status?: number }).status;
    // The reason goes to the log only.
    console.error('GymPal failed', status ?? '', e instanceof Error ? e.message.slice(0, 200) : '');
    if (status === 429 || status === 529) return fail(503, 'GymPal is busy. Try again in a minute.');
    return fail(502, 'GymPal is having trouble. Try again soon.');
  }
});
