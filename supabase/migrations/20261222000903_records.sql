-- Routines, the user's own exercises and body measurements. Each row is one JSON object from src/lib/types.ts.
create table public.records (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('routine', 'exercise', 'measure')),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 16384),
  updated_ms bigint not null,
  synced_at timestamptz not null default clock_timestamp()
);
create index records_sync on public.records (user_id, synced_at);

alter table public.records enable row level security;
create policy "own records" on public.records for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.records from anon, authenticated;
grant select, insert, update, delete on public.records to authenticated;
grant all on public.records to service_role;

-- Same rule as workouts: a late, older edit never replaces a newer one.
create trigger keep_newest_record before insert or update on public.records
  for each row execute function public.keep_newest_workout();
