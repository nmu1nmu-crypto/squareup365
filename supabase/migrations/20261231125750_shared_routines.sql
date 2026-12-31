-- Routines people share with a link. Anyone who has the code can read one, nobody can list them, and they never say who
-- shared them.
create table public.shared_routines (
  code text primary key check (code ~ '^[a-z2-9]{8}$'),
  user_id uuid not null references auth.users (id) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now()
);
-- Sharing the same routine again gives the same link.
create unique index shared_routines_same on public.shared_routines (user_id, md5(data::text));

alter table public.shared_routines enable row level security;
revoke all on public.shared_routines from anon, authenticated;
grant all on public.shared_routines to service_role;

-- Saves a routine for the signed-in user and gives back the code for its link.
create function public.share_routine(routine jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  -- No i, l, o, 0 or 1, which are easy to mix up.
  letters constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  made text;
  bytes bytea;
begin
  if me is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  if jsonb_typeof(routine) is distinct from 'object' or routine -> 'v' is distinct from '1'::jsonb
    or jsonb_typeof(routine -> 't') is distinct from 'string' or char_length(routine ->> 't') > 40
    or jsonb_typeof(routine -> 'i') is distinct from 'array' or octet_length(routine::text) > 40000 then
    raise exception 'not a routine' using errcode = '22023';
  end if;
  if jsonb_array_length(routine -> 'i') not between 1 and 60 then
    raise exception 'not a routine' using errcode = '22023';
  end if;
  -- One at a time per person, so the daily limit can't be passed by sending many at once.
  perform pg_advisory_xact_lock(hashtextextended('share' || me::text, 0));
  select s.code into made from public.shared_routines s where s.user_id = me and md5(s.data::text) = md5(routine::text);
  if made is not null then
    return made;
  end if;
  if (select count(*) from public.shared_routines s where s.user_id = me and s.created_at > now() - interval '1 day') >= 50 then
    raise exception 'too many today' using errcode = 'P0001', hint = 'limit';
  end if;
  loop
    -- Bytes 6 and 8 of a random uuid are partly fixed, so they are left out.
    bytes := uuid_send(gen_random_uuid());
    select string_agg(substr(letters, get_byte(bytes, n) % length(letters) + 1, 1), '') into made from unnest(array[0, 1, 2, 3, 4, 5, 10, 11]) n;
    insert into public.shared_routines (code, user_id, data) values (made, me, routine) on conflict (code) do nothing;
    exit when found;
  end loop;
  return made;
end $$;

-- The routine behind a link, or null. Open to everyone, because the website and people without an account need it.
create function public.shared_routine(code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select s.data from public.shared_routines s where s.code = shared_routine.code;
$$;

revoke all on function public.share_routine(jsonb), public.shared_routine(text) from public, anon;
grant execute on function public.share_routine(jsonb) to authenticated;
grant execute on function public.shared_routine(text) to anon, authenticated;
