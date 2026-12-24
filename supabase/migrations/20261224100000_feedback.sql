-- What people ask for and tell us. Requests for the same thing share a topic, so they can be counted together.
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('exercise', 'equipment', 'app')),
  -- The name without capitals, punctuation or a plural s. A message about the app uses its own id, so it is never merged.
  topic text not null check (topic <> ''),
  name text check (char_length(name) <= 60),
  note text check (char_length(note) <= 500),
  app_version text check (char_length(app_version) <= 40),
  device text check (char_length(device) <= 80),
  status text not null default 'sent' check (status in ('sent', 'making', 'added', 'declined', 'read')),
  created_at timestamptz not null default now(),
  check (case when kind = 'app' then note is not null else name is not null end),
  unique (user_id, kind, topic)
);
create index feedback_topic on public.feedback (kind, topic);

-- Who may read everyone's feedback. Rows are added by hand in the database, never by the app.
create table public.owners (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.feedback enable row level security;
alter table public.owners enable row level security;
create policy "read own feedback" on public.feedback for select to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.feedback, public.owners from anon, authenticated;
grant select on public.feedback to authenticated;
grant all on public.feedback, public.owners to service_role;

-- Saves one request or message for the signed-in user. Asking again for the same thing updates the first one.
create function public.send_feedback(kind text, name text default null, note text default null, app_version text default null, device text default null) returns void
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  new_id uuid := gen_random_uuid();
  new_name text := nullif(btrim(send_feedback.name), '');
  new_note text := nullif(btrim(send_feedback.note), '');
  new_topic text;
  answer text;
begin
  if me is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  -- One at a time per person, so the daily limit can't be passed by sending many at once.
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  if (select count(*) from public.feedback f where f.user_id = me and f.created_at > now() - interval '1 day') >= 10 then
    raise exception 'too many today' using errcode = 'P0001', hint = 'limit';
  end if;

  if send_feedback.kind = 'app' then
    new_topic := new_id::text;
  else
    new_topic := btrim(regexp_replace(lower(new_name), '[[:space:][:punct:]]+', ' ', 'g'));
    new_topic := regexp_replace(regexp_replace(new_topic, '^(a|an|the) (.)', '\2'), '([^s])s$', '\1');
    -- Someone asking for what others already asked for sees the answer they got.
    select f.status into answer from public.feedback f where f.kind = send_feedback.kind and f.topic = new_topic order by f.created_at desc limit 1;
  end if;

  insert into public.feedback as f (id, user_id, kind, topic, name, note, app_version, device, status)
  values (new_id, me, send_feedback.kind, new_topic, case when send_feedback.kind <> 'app' then new_name end, new_note,
    case when send_feedback.kind = 'app' then left(send_feedback.app_version, 40) end,
    case when send_feedback.kind = 'app' then left(send_feedback.device, 80) end, coalesce(answer, 'sent'))
  on conflict (user_id, kind, topic) do update
    set name = excluded.name, note = coalesce(excluded.note, f.note), created_at = excluded.created_at;
end $$;

-- Lets the app show the owner's page only to the owner. The functions below check it again.
create function public.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.owners where user_id = auth.uid());
$$;

-- Everyone's feedback, for the owner only. Never says who sent it.
create function public.all_feedback() returns table (kind text, topic text, name text, people int, last_at timestamptz, status text, notes text[], app_version text, device text)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.is_owner() then
    raise exception 'owner only' using errcode = '42501';
  end if;
  return query
    select f.kind, f.topic, mode() within group (order by f.name), count(*)::int, max(f.created_at),
      (array_agg(f.status order by f.created_at desc))[1],
      coalesce(array_agg(f.note order by f.created_at desc) filter (where f.note is not null), '{}'),
      max(f.app_version), max(f.device)
    from public.feedback f
    group by f.kind, f.topic
    order by count(*) desc, max(f.created_at) desc
    limit 1000;
end $$;

-- Answers everyone who asked for the same thing at once.
create function public.answer_feedback(kind text, topic text, status text) returns void
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.is_owner() then
    raise exception 'owner only' using errcode = '42501';
  end if;
  if (answer_feedback.kind = 'app') <> (answer_feedback.status = 'read') and answer_feedback.status <> 'sent' then
    raise exception 'wrong answer for this kind';
  end if;
  update public.feedback f set status = answer_feedback.status
  where f.kind = answer_feedback.kind and f.topic = answer_feedback.topic;
end $$;

revoke all on function public.send_feedback(text, text, text, text, text), public.is_owner(), public.all_feedback(), public.answer_feedback(text, text, text) from public, anon;
grant execute on function public.send_feedback(text, text, text, text, text), public.is_owner(), public.all_feedback(), public.answer_feedback(text, text, text) to authenticated;
