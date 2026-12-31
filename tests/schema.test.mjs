// Runs the real migration in an in-process Postgres and checks row-level security.
import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const W = '00000000-0000-4000-8000-000000000001';
const MIGRATIONS = new URL('../supabase/migrations/', import.meta.url);

/** A fresh database with two people, and a way to run SQL as one of them. */
async function start() {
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
  return { db, as };
}

test('users only reach their own rows', async () => {
  const { db, as } = await start();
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

test('feedback is private, merged by name and answered by the owner only', async () => {
  const { db, as } = await start();
  const send = (uid, kind, name, note = '') => as(uid, `select send_feedback('${kind}', '${name}', '${note}', '1.0.0', 'iPhone 17')`);
  const mine = async (uid) => (await as(uid, 'select kind, name, note, status, device from feedback order by created_at')).rows;
  const all = async (uid) => (await as(uid, 'select * from all_feedback()')).rows;

  await send(A, 'exercise', 'Zercher squat');
  await send(A, 'exercise', ' zercher  SQUATS ', 'Bar in the elbows');
  await send(B, 'exercise', 'Zercher-squat');
  await send(B, 'equipment', 'A sled');
  await send(A, 'app', '', 'Love it');
  await send(A, 'app', '', 'Love it');
  assert.deepEqual((await mine(A)).map((f) => f.kind), ['exercise', 'app', 'app'], 'asking twice for the same thing counts once');
  assert.equal((await mine(A))[0].note, 'Bar in the elbows');
  assert.equal((await mine(A))[0].device, null, 'the phone is only kept with messages about the app');
  assert.equal((await mine(B)).length, 2);

  await assert.rejects(send('', 'exercise', 'Sled push'), 'signed out');
  await assert.rejects(as('', `select send_feedback('exercise', 'x')`, 'anon'));
  await assert.rejects(send(A, 'exercise', ' '));
  await assert.rejects(send(A, 'exercise', '!!!'));
  await assert.rejects(send(A, 'other', 'x'));
  await assert.rejects(send(A, 'app', 'x', ''));
  await assert.rejects(send(A, 'exercise', 'x'.repeat(61)));
  await assert.rejects(as(A, `insert into feedback (user_id, kind, topic, name) values ('${A}', 'exercise', 'x', 'x')`), 'only through send_feedback');
  await assert.rejects(as(A, `update feedback set status = 'added'`));

  await assert.rejects(all(A));
  await assert.rejects(as(A, `select answer_feedback('exercise', 'zercher squat', 'added')`));
  await assert.rejects(as(A, `insert into owners values ('${A}')`), 'nobody can make themselves the owner');
  await db.exec(`insert into owners values ('${B}')`);
  assert.equal((await as(A, 'select is_owner() o')).rows[0].o, false);
  await assert.rejects(as(A, 'select * from owners'));
  assert.equal((await as(B, 'select is_owner() o')).rows[0].o, true);

  const list = await all(B);
  assert.equal(list.length, 4);
  assert.deepEqual([list[0].topic, list[0].people, list[0].notes], ['zercher squat', 2, ['Bar in the elbows']]);
  assert.ok(!JSON.stringify(list).includes(A), 'never says who asked');
  assert.equal(list.find((f) => f.kind === 'equipment').topic, 'sled');

  await as(B, `select answer_feedback('exercise', 'zercher squat', 'making')`);
  assert.equal((await mine(A))[0].status, 'making');
  assert.equal((await mine(B))[0].status, 'making');
  await assert.rejects(as(B, `select answer_feedback('exercise', 'zercher squat', 'read')`));
  const message = list.find((f) => f.kind === 'app');
  await assert.rejects(as(B, `select answer_feedback('app', '${message.topic}', 'added')`));
  await as(B, `select answer_feedback('app', '${message.topic}', 'read')`);
  assert.deepEqual((await mine(A)).slice(1).map((f) => f.status).sort(), ['read', 'sent']);
  await as(B, `select answer_feedback('equipment', 'sled', 'declined')`);
  await send(A, 'equipment', 'Sled');
  assert.equal((await mine(A)).at(-1).status, 'declined', 'a later ask gets the same answer');

  for (let i = 0; i < 6; i++) await send(A, 'exercise', `Move ${i}`);
  await assert.rejects(send(A, 'exercise', 'One too many'), /too many today/);

  await db.exec(`delete from auth.users where id = '${A}'`);
  assert.equal((await db.query('select * from feedback')).rows.length, 2, 'deleting the account deletes its feedback');
});

test('a shared routine is found by its code only', async () => {
  const { db, as } = await start();
  const routine = (title, n = 1) => JSON.stringify({ v: 1, t: title, r: 60, i: Array.from({ length: n }, () => ['push-up', 3, 10]), x: [] });
  const share = async (uid, json, role) => (await as(uid, `select share_routine('${json}') c`, role)).rows[0].c;
  const read = async (code) => (await as('', `select shared_routine('${code}') r`, 'anon')).rows[0].r;

  const code = await share(A, routine('Legs'));
  assert.match(code, /^[a-hjkmnp-z2-9]{8}$/);
  assert.deepEqual(await read(code), JSON.parse(routine('Legs')), 'people without an account can open it');
  assert.equal(await read('aaaaaaaa'), null);
  assert.equal(await share(A, routine('Legs')), code, 'the same routine keeps its link');
  assert.notEqual(await share(B, routine('Legs')), code);
  assert.notEqual(await share(A, routine('Arms')), code);

  await assert.rejects(as(A, 'select * from shared_routines'), 'nobody can list them');
  await assert.rejects(as('', 'select * from shared_routines', 'anon'));
  await assert.rejects(share('', routine('X')), /sign in first/);
  await assert.rejects(share('', routine('X'), 'anon'));
  for (const bad of ['[]', 'null', '{"v":1}', '{"v":2,"t":"x","i":[1]}', routine('x', 0), routine('x', 61), routine('x'.repeat(41)), JSON.stringify({ ...JSON.parse(routine('x')), x: 'x'.repeat(40000) })]) await assert.rejects(share(A, bad), /not a routine/, bad.slice(0, 60));

  for (let n = 0; n < 48; n++) await share(A, routine(`R${n}`));
  await assert.rejects(share(A, routine('One too many')), /too many today/);
  assert.equal(await share(A, routine('Legs')), code, 'one already shared still works');

  await db.exec(`delete from auth.users where id = '${A}'`);
  assert.equal(await read(code), null, 'deleting the account ends its links');
});
