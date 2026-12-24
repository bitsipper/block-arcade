-- Tables live in a schema the public API can't see. The app only reaches them through two functions,
-- and both need the player's secret save code. Only a hash of the code is stored.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.saves (
  id text primary key,
  data jsonb not null,
  rev integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table private.save_history (
  id bigint generated always as identity primary key,
  save_id text not null references private.saves(id) on delete cascade,
  data jsonb not null,
  rev integer not null,
  saved_at timestamptz not null default now()
);
create index save_history_lookup on private.save_history (save_id, saved_at desc);
alter table private.saves enable row level security;
alter table private.save_history enable row level security;

create function private.save_id(code text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to('block-arcade/' || upper(regexp_replace(code, '[^A-Za-z0-9]', '', 'g')), 'UTF8')), 'hex')
$$;

create function public.cloud_load(code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r private.saves;
begin
  if length(regexp_replace(coalesce(code, ''), '[^A-Za-z0-9]', '', 'g')) <> 20 then return jsonb_build_object('error', 'bad_code'); end if;
  select * into r from private.saves where id = private.save_id(code);
  if not found then return jsonb_build_object('missing', true); end if;
  return jsonb_build_object('rev', r.rev, 'data', r.data, 'updated_at', r.updated_at);
end $$;

-- Saves only if the caller has seen the latest copy. Otherwise it returns that copy so the app can merge.
create function public.cloud_save(code text, data jsonb, base_rev integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare k text; r private.saves; last_at timestamptz;
begin
  if length(regexp_replace(coalesce(code, ''), '[^A-Za-z0-9]', '', 'g')) <> 20 then return jsonb_build_object('error', 'bad_code'); end if;
  if data is null or jsonb_typeof(data) <> 'object' or coalesce(data->>'v', '') <> '1' or jsonb_typeof(data->'games') is distinct from 'object'
     or octet_length(data::text) > 100000 then return jsonb_build_object('error', 'bad_data'); end if;
  k := private.save_id(code);
  select * into r from private.saves where id = k for update;
  if not found then
    if (select count(*) from private.saves) >= 200 then return jsonb_build_object('error', 'full'); end if;
    insert into private.saves (id, data) values (k, data) on conflict (id) do nothing;
    if found then return jsonb_build_object('ok', true, 'rev', 1); end if;
    select * into r from private.saves where id = k for update;
  end if;
  if r.rev is distinct from base_rev then return jsonb_build_object('conflict', true, 'rev', r.rev, 'data', r.data); end if;
  -- Keep about one older copy a day, 14 at most.
  select max(saved_at) into last_at from private.save_history where save_id = k;
  if last_at is null or last_at < now() - interval '20 hours' then
    insert into private.save_history (save_id, data, rev) values (k, r.data, r.rev);
    delete from private.save_history h where h.save_id = k and h.id not in
      (select x.id from private.save_history x where x.save_id = k order by x.saved_at desc, x.id desc limit 14);
  end if;
  update private.saves s set data = cloud_save.data, rev = s.rev + 1, updated_at = now() where s.id = k;
  return jsonb_build_object('ok', true, 'rev', r.rev + 1);
end $$;

revoke all on function private.save_id(text) from public, anon, authenticated;
revoke all on function public.cloud_load(text) from public, anon, authenticated;
revoke all on function public.cloud_save(text, jsonb, integer) from public, anon, authenticated;
grant execute on function public.cloud_load(text) to anon;
grant execute on function public.cloud_save(text, jsonb, integer) to anon;
