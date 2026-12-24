import type { PostgrestError } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import { modelName } from 'expo-device';
import { create } from 'zustand';
import { MONTHS } from './format';
import { supabase } from './supabase';

export type FeedbackKind = 'exercise' | 'equipment' | 'app';
export type FeedbackStatus = 'sent' | 'making' | 'added' | 'declined' | 'read';

/** Something this person asked for or told us. */
export type Sent = { id: string; kind: FeedbackKind; name: string | null; note: string | null; status: FeedbackStatus; created_at: string };
/** The same request from everyone who made it, or one message about the app. */
export type Asked = { kind: FeedbackKind; topic: string; name: string | null; people: number; last_at: string; status: FeedbackStatus; notes: string[]; app_version: string | null; device: string | null };

export const STATUS_LABEL: Record<FeedbackStatus, string> = { sent: 'Sent', making: 'Being made', added: 'Added', declined: 'Not this time', read: 'Read' };
/** What a request can be answered with. Messages about the app are only marked as read. */
export const ANSWERS: FeedbackStatus[] = ['sent', 'making', 'added', 'declined'];
export const NAME_LENGTH = 60;
export const NOTE_LENGTH = 500;

const EMPTY = { sent: null as Sent[] | null, owner: false, asked: null as Asked[] | null };
/** Kept while the app is open, so pages show the last answer while they ask again. */
export const useFeedback = create<typeof EMPTY>(() => EMPTY);

// Goes up when someone signs out, so an answer still on its way isn't shown to the next person.
let turn = 0;
export function forgetFeedback(): void {
  turn++;
  useFeedback.setState(EMPTY);
}

async function ask<T>(request: PromiseLike<{ data: unknown; error: PostgrestError | null }>, otherwise: string): Promise<T> {
  const { data, error } = await request;
  if (error) throw new Error(error.hint === 'limit' ? 'That’s a lot for one day. Try again tomorrow.' : otherwise);
  return data as T;
}

/** Whether there is something to send: a name with a letter or number in it, or a message. */
export const canSend = (kind: FeedbackKind, name: string, note: string) => (kind === 'app' ? note.trim() !== '' : /[\p{L}\p{N}]/u.test(name));

export async function sendFeedback(kind: FeedbackKind, name: string, note: string): Promise<void> {
  const about = kind === 'app' ? { app_version: Constants.expoConfig?.version ?? null, device: modelName } : { name: name.trim() };
  await ask(supabase!.rpc('send_feedback', { kind, note: note.trim() || null, ...about }), 'Couldn’t send it. Check your connection and try again.');
}

export async function loadSent(): Promise<void> {
  const mine = turn;
  const sent = await ask<Sent[]>(supabase!.from('feedback').select('id, kind, name, note, status, created_at').order('created_at', { ascending: false }).limit(200), 'Couldn’t load this. Check your connection and try again.');
  if (mine === turn) useFeedback.setState({ sent });
}

/** Whether this account may read everyone's feedback. The server decides, and checks again on every request. */
export async function loadOwner(): Promise<void> {
  const mine = turn;
  const owner = await ask<boolean>(supabase!.rpc('is_owner'), 'Couldn’t check your account.');
  if (mine === turn) useFeedback.setState({ owner });
}

/** Most wanted first, with anything already dealt with at the end. */
export const inOrder = (list: Asked[]): Asked[] => {
  const open = (a: Asked) => a.status === 'sent' || a.status === 'making';
  return [...list.filter(open), ...list.filter((a) => !open(a))];
};

export async function loadAsked(): Promise<void> {
  const mine = turn;
  const asked = await ask<Asked[]>(supabase!.rpc('all_feedback'), 'Couldn’t load this. Check your connection and try again.');
  if (mine === turn) useFeedback.setState({ asked });
}

export async function answer({ kind, topic }: Pick<Asked, 'kind' | 'topic'>, status: FeedbackStatus): Promise<void> {
  await ask(supabase!.rpc('answer_feedback', { kind, topic, status }), 'Couldn’t save your answer. Check your connection and try again.');
  useFeedback.setState((s) => ({ asked: s.asked?.map((a) => (a.kind === kind && a.topic === topic ? { ...a, status } : a)) ?? null }));
}

/** "today", "yesterday" or "20 Dec", with the year once it isn't this one. */
export function dayOf(date: string, now = Date.now()): string {
  const d = new Date(date);
  const today = new Date(now);
  if (d.toDateString() === today.toDateString()) return 'today';
  if (d.toDateString() === new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1).toDateString()) return 'yesterday';
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}${d.getFullYear() === today.getFullYear() ? '' : ` ${d.getFullYear()}`}`;
}
