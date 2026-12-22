-- SquareUp365 backend. The phone is the source of truth while offline; these tables are its backup.

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 8192),
  updated_at timestamptz not null default now()
);

create table public.workouts (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  -- The Workout object from src/lib/types.ts, including its deletedAt tombstone.
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 65536),
  updated_ms bigint not null,
  synced_at timestamptz not null default clock_timestamp()
);
create index workouts_sync on public.workouts (user_id, synced_at);

-- Written only by the billing webhook (service role). The app can read it, never change it.
create table public.entitlements (
  user_id uuid primary key references auth.users (id) on delete cascade,
  active_until timestamptz not null,
  updated_at timestamptz not null default now()
);

create table public.coach_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  requests int not null default 0,
  primary key (user_id, day)
);

alter table public.profiles enable row level security;
alter table public.workouts enable row level security;
alter table public.entitlements enable row level security;
alter table public.coach_usage enable row level security;

create policy "own profile" on public.profiles for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own workouts" on public.workouts for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "read own entitlement" on public.entitlements for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.profiles, public.workouts, public.entitlements, public.coach_usage from anon, authenticated;
grant select, insert, update, delete on public.profiles, public.workouts to authenticated;
grant select on public.entitlements to authenticated;
grant all on public.profiles, public.workouts, public.entitlements, public.coach_usage to service_role;

-- An older edit arriving late never replaces a newer one, and every accepted write gets a new cursor.
create function public.keep_newest_workout() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.updated_ms < old.updated_ms then
    return null;
  end if;
  new.synced_at := clock_timestamp();
  return new;
end $$;
create trigger keep_newest_workout before insert or update on public.workouts
  for each row execute function public.keep_newest_workout();

-- Counts one coach request for the signed-in user and returns today's total.
create function public.bump_coach_usage() returns int
language sql security definer set search_path = '' as $$
  insert into public.coach_usage (user_id, requests) values (auth.uid(), 1)
  on conflict (user_id, day) do update set requests = public.coach_usage.requests + 1
  returning requests;
$$;
revoke all on function public.bump_coach_usage() from public, anon;
grant execute on function public.bump_coach_usage() to authenticated;
