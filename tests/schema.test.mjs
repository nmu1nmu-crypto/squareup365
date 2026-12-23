// Runs the real migration in an in-process Postgres and checks row-level security.
import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const W = '00000000-0000-4000-8000-000000000001';
const MIGRATIONS = new URL('../supabase/migrations/', import.meta.url);

test('users only reach their own rows', async () => {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; grant usage on schema auth to public;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    insert into auth.users values ('${A}'), ('${B}');`);
  for (const file of readdirSync(MIGRATIONS).sort()) await db.exec(readFileSync(new URL(file, MIGRATIONS), 'utf8'));
  const as = async (uid, sql, role = 'authenticated') => {
    await db.exec(`reset role; set app.uid = '${uid}'; set role ${role};`);
    try { return await db.query(sql); } finally { await db.exec('reset role'); }
  };
  const save = (uid, ms) => as(uid, `insert into workouts (id, user_id, data, updated_ms) values ('${W}', '${uid}', '{"v":${ms}}', ${ms})
    on conflict (id) do update set data = excluded.data, updated_ms = excluded.updated_ms`);

  await save(A, 10);
  assert.equal((await as(A, 'select * from workouts')).rows.length, 1);
  assert.equal((await as(B, 'select * from workouts')).rows.length, 0);
  await assert.rejects(as('', 'select * from workouts', 'anon'));
  await assert.rejects(as(B, `insert into workouts (id, user_id, data, updated_ms) values (gen_random_uuid(), '${A}', '{}', 1)`));
  await assert.rejects(save(B, 99), 'another user cannot take over a workout id');
  assert.equal((await as(B, `delete from workouts`)).affectedRows, 0);

  const cursor = (await as(A, 'select synced_at from workouts')).rows[0].synced_at;
  await save(A, 5);
  assert.equal((await as(A, 'select data from workouts')).rows[0].data.v, 10, 'a late, older edit is ignored');
  await save(A, 20);
  const row = (await as(A, 'select data, synced_at from workouts')).rows[0];
  assert.equal(row.data.v, 20);
  assert.ok(row.synced_at >= cursor);

  await assert.rejects(as(A, `insert into entitlements values ('${A}', now() + interval '1 year')`), 'nobody can grant themselves premium');
  await assert.rejects(as(A, 'select * from coach_usage'));
  assert.equal((await as(A, 'select bump_coach_usage() n')).rows[0].n, 1);
  assert.equal((await as(A, 'select bump_coach_usage() n')).rows[0].n, 2);
  assert.equal((await as(B, 'select bump_coach_usage() n')).rows[0].n, 1);
  await assert.rejects(as('', 'select bump_coach_usage()', 'anon'));

  const record = (uid, kind, ms) => as(uid, `insert into records (id, user_id, kind, data, updated_ms) values ('${W}', '${uid}', '${kind}', '{"v":${ms}}', ${ms})
    on conflict (id) do update set data = excluded.data, updated_ms = excluded.updated_ms`);
  await record(A, 'routine', 10);
  await record(A, 'routine', 5);
  assert.equal((await as(A, 'select data from records')).rows[0].data.v, 10, 'a late, older edit is ignored');
  assert.equal((await as(B, 'select * from records')).rows.length, 0);
  await assert.rejects(record(B, 'routine', 99), 'another user cannot take over a record id');
  await assert.rejects(as(A, `insert into records (id, user_id, kind, data, updated_ms) values (gen_random_uuid(), '${A}', 'other', '{}', 1)`));
  await assert.rejects(as('', 'select * from records', 'anon'));

  await db.exec(`delete from auth.users where id = '${A}'`);
  assert.equal((await db.query('select * from workouts')).rows.length, 0, 'deleting the account deletes its data');
  assert.equal((await db.query('select * from records')).rows.length, 0);
});
