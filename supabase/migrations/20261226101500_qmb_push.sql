-- Optional phone messages. Off until qmb_push_settings says otherwise: 'test' is for the listed accounts only, 'on' is for everyone.
create table public.qmb_push_settings (
  only_row boolean primary key default true check (only_row),
  mode text not null default 'off' check (mode in ('off','test','on')),
  testers uuid[] not null default '{}'
);
insert into public.qmb_push_settings default values;

-- One row per phone that said yes. The endpoint is a private delivery address, so nothing here is ever sent to a player.
-- Only the four browser makers' own delivery services are accepted; the function checks this again before sending.
create table public.qmb_push_devices (
  endpoint text primary key check (length(endpoint) <= 800 and endpoint ~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+notify\.windows\.com)/[!-~]+$'),
  account_id uuid not null references public.qmb_accounts(id) on delete cascade,
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  grudge boolean not null,
  best boolean not null,
  created_at timestamptz not null default now(),
  check (grudge or best)
);
create index qmb_push_devices_account on public.qmb_push_devices (account_id);

-- The day each player was last messaged, for the one-a-day limit.
create table public.qmb_push_last (
  account_id uuid primary key references public.qmb_accounts(id) on delete cascade,
  sent_on date not null
);
alter table public.qmb_push_settings enable row level security;
alter table public.qmb_push_devices enable row level security;
alter table public.qmb_push_last enable row level security;
revoke all on public.qmb_push_settings, public.qmb_push_devices, public.qmb_push_last from public, anon, authenticated;

-- 'on' or 'test' if this player can use phone messages, otherwise nothing.
create function public.qmb_push_allowed(p_account uuid) returns text
language sql stable security invoker set search_path = '' as $$
  select s.mode from public.qmb_push_settings s where s.mode = 'on' or (s.mode = 'test' and p_account = any (s.testers));
$$;

-- The sending key lives in the vault. The function makes it the first time it is needed and it never leaves Supabase.
-- With no argument this reads it. With one, it is kept only if there isn't a key yet; either way the stored key comes back.
create function public.qmb_push_key(p_new text default null) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare v_key text;
begin
  perform pg_catalog.pg_advisory_xact_lock(7151226);
  select d.decrypted_secret into v_key from vault.decrypted_secrets d where d.name = 'qmb_push_key';
  if v_key is null and p_new is not null then
    perform vault.create_secret(p_new, 'qmb_push_key', 'Signs Street to Strip phone messages');
    v_key := p_new;
  end if;
  return v_key;
end $$;

-- Saying yes, or changing what to hear about. A phone belongs to whoever is using it now. Three phones each, newest kept.
create function public.qmb_push_on(p_account uuid, p_endpoint text, p_p256dh text, p_auth text, p_grudge boolean, p_best boolean) returns boolean
language plpgsql volatile security invoker set search_path = '' as $$
begin
  if public.qmb_push_allowed(p_account) is null then return false; end if;
  insert into public.qmb_push_devices as d (endpoint, account_id, p256dh, auth, grudge, best)
  values (p_endpoint, p_account, p_p256dh, p_auth, p_grudge, p_best)
  on conflict (endpoint) do update set account_id = excluded.account_id, p256dh = excluded.p256dh, auth = excluded.auth,
    grudge = excluded.grudge, best = excluded.best, created_at = now();
  delete from public.qmb_push_devices d where d.account_id = p_account and d.endpoint <> p_endpoint and d.endpoint not in (
    select k.endpoint from public.qmb_push_devices k where k.account_id = p_account and k.endpoint <> p_endpoint order by k.created_at desc limit 2);
  return true;
end $$;

-- The phones to message now, if any. Asking uses up that player's one message for the day.
-- Nothing between 9 pm and 9 am in Melbourne: the game still tells them next time they open it. 'test' is only for testers.
create function public.qmb_push_claim(p_account uuid, p_kind text, p_now timestamptz default now())
returns table (endpoint text, p256dh text, auth text)
language plpgsql volatile security invoker set search_path = '' as $$
declare v_local timestamp := p_now at time zone 'Australia/Melbourne';
begin
  if p_kind not in ('grudge','best','test') or public.qmb_push_allowed(p_account) is null then return; end if;
  if p_kind = 'test' then
    if public.qmb_push_allowed(p_account) <> 'test' then return; end if;
    return query select d.endpoint, d.p256dh, d.auth from public.qmb_push_devices d where d.account_id = p_account;
    return;
  end if;
  if extract(hour from v_local) not between 9 and 20 then return; end if;
  if not exists (select 1 from public.qmb_push_devices d where d.account_id = p_account and case p_kind when 'grudge' then d.grudge else d.best end) then return; end if;
  insert into public.qmb_push_last as l (account_id, sent_on) values (p_account, v_local::date)
    on conflict (account_id) do update set sent_on = excluded.sent_on where l.sent_on < excluded.sent_on;
  if not found then return; end if;
  return query select d.endpoint, d.p256dh, d.auth from public.qmb_push_devices d
    where d.account_id = p_account and case p_kind when 'grudge' then d.grudge else d.best end;
end $$;

-- Whose best this race has just beaten for the first time, among those who asked to hear about it.
create function public.qmb_push_beaten(p_account uuid, p_race bigint) returns setof uuid
language sql stable security invoker set search_path = '' as $$
  with race as (select r.elapsed_time as et from public.qmb_race_results r where r.id = p_race and r.account_id = p_account),
  prior as (select min(r.elapsed_time) as best from public.qmb_race_results r where r.account_id = p_account and r.id <> p_race),
  hearing as (select distinct d.account_id from public.qmb_push_devices d where d.best and d.account_id <> p_account)
  select h.account_id from hearing h cross join race cross join prior
  cross join lateral (select min(r.elapsed_time) as best from public.qmb_race_results r where r.account_id = h.account_id) mine
  where race.et < mine.best and (prior.best is null or prior.best >= mine.best)
  limit 50;
$$;

revoke all on function public.qmb_push_allowed(uuid), public.qmb_push_key(text), public.qmb_push_on(uuid, text, text, text, boolean, boolean),
  public.qmb_push_claim(uuid, text, timestamptz), public.qmb_push_beaten(uuid, bigint) from public, anon, authenticated;
grant execute on function public.qmb_push_allowed(uuid), public.qmb_push_key(text), public.qmb_push_on(uuid, text, text, text, boolean, boolean),
  public.qmb_push_claim(uuid, text, timestamptz), public.qmb_push_beaten(uuid, bigint) to service_role;
