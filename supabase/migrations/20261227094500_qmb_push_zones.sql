-- Phone messages keep each phone's own hours, 9 am to 9 pm where the player is, instead of Melbourne's for everyone.
-- The zone is a name like 'Europe/London', so daylight saving looks after itself. It is only a rough region, and goes when the phone's row does.
alter table public.qmb_push_devices add column zone text check (zone ~ '^[A-Za-z_]+(/[A-Za-z0-9_+-]+){1,2}$' and length(zone) <= 40);

-- The zone if the database knows it, otherwise nothing, which means Melbourne.
create function public.qmb_push_zone(p_zone text) returns text
language sql stable security invoker set search_path = '' as $$
  select z.name from pg_catalog.pg_timezone_names z where z.name = p_zone and p_zone ~ '^[A-Za-z_]+(/[A-Za-z0-9_+-]+){1,2}$' and length(p_zone) <= 40 limit 1;
$$;

drop function public.qmb_push_on(uuid, text, text, text, boolean, boolean);
create function public.qmb_push_on(p_account uuid, p_endpoint text, p_p256dh text, p_auth text, p_grudge boolean, p_best boolean, p_zone text default null) returns boolean
language plpgsql volatile security invoker set search_path = '' as $$
begin
  if public.qmb_push_allowed(p_account) is null then return false; end if;
  insert into public.qmb_push_devices as d (endpoint, account_id, p256dh, auth, grudge, best, zone)
  values (p_endpoint, p_account, p_p256dh, p_auth, p_grudge, p_best, public.qmb_push_zone(p_zone))
  on conflict (endpoint) do update set account_id = excluded.account_id, p256dh = excluded.p256dh, auth = excluded.auth,
    grudge = excluded.grudge, best = excluded.best, zone = excluded.zone, created_at = now();
  delete from public.qmb_push_devices d where d.account_id = p_account and d.endpoint <> p_endpoint and d.endpoint not in (
    select k.endpoint from public.qmb_push_devices k where k.account_id = p_account and k.endpoint <> p_endpoint order by k.created_at desc limit 2);
  return true;
end $$;

-- The phones to message now, if any: those that want this kind and are between 9 am and 9 pm where they are. The one a day is by the
-- player's own date, on the phone they used last. Nothing is used up when every phone is asleep; the game still tells them when it is next opened.
create or replace function public.qmb_push_claim(p_account uuid, p_kind text, p_now timestamptz default now())
returns table (endpoint text, p256dh text, auth text)
language plpgsql volatile security invoker set search_path = '' as $$
declare v_today date;
begin
  if p_kind not in ('grudge','best','test') or public.qmb_push_allowed(p_account) is null then return; end if;
  if p_kind = 'test' then
    if public.qmb_push_allowed(p_account) <> 'test' then return; end if;
    return query select d.endpoint, d.p256dh, d.auth from public.qmb_push_devices d where d.account_id = p_account;
    return;
  end if;
  select (p_now at time zone coalesce(d.zone, 'Australia/Melbourne'))::date into v_today from public.qmb_push_devices d
    where d.account_id = p_account and case p_kind when 'grudge' then d.grudge else d.best end
      and extract(hour from p_now at time zone coalesce(d.zone, 'Australia/Melbourne')) between 9 and 20
    order by d.created_at desc limit 1;
  if v_today is null then return; end if;
  insert into public.qmb_push_last as l (account_id, sent_on) values (p_account, v_today)
    on conflict (account_id) do update set sent_on = excluded.sent_on where l.sent_on < excluded.sent_on;
  if not found then return; end if;
  return query select d.endpoint, d.p256dh, d.auth from public.qmb_push_devices d
    where d.account_id = p_account and case p_kind when 'grudge' then d.grudge else d.best end
      and extract(hour from p_now at time zone coalesce(d.zone, 'Australia/Melbourne')) between 9 and 20;
end $$;

revoke all on function public.qmb_push_zone(text), public.qmb_push_on(uuid, text, text, text, boolean, boolean, text), public.qmb_push_claim(uuid, text, timestamptz) from public, anon, authenticated;
grant execute on function public.qmb_push_zone(text), public.qmb_push_on(uuid, text, text, text, boolean, boolean, text), public.qmb_push_claim(uuid, text, timestamptz) to service_role;
