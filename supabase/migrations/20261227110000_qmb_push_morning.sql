-- A phone message that comes up while a player is asleep waits for 9 am where they are, instead of being dropped.
-- One waiting message each. It holds no address, only who and which of the two kinds, and is forgotten once sent, once they open the game, or after a day.
create table public.qmb_push_held (
  account_id uuid primary key references public.qmb_accounts(id) on delete cascade,
  kind text not null check (kind in ('grudge','best')),
  held_at timestamptz not null default now()
);
alter table public.qmb_push_held enable row level security;
revoke all on public.qmb_push_held from public, anon, authenticated;
grant select, insert, update, delete on public.qmb_push_held to service_role;

-- As before (20261227094500_qmb_push_zones.sql), except that when every phone wanting this is asleep it is kept for the morning.
-- A grudge takes the place of a beaten best, never the other way round. A day's message already used is still the end of it for that day.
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
  if v_today is null then
    insert into public.qmb_push_held as h (account_id, kind, held_at)
      select p_account, p_kind, p_now where exists (select 1 from public.qmb_push_devices d
        where d.account_id = p_account and case p_kind when 'grudge' then d.grudge else d.best end)
      on conflict (account_id) do update set kind = excluded.kind, held_at = excluded.held_at where excluded.kind = 'grudge' or h.kind = 'best';
    return;
  end if;
  insert into public.qmb_push_last as l (account_id, sent_on) values (p_account, v_today)
    on conflict (account_id) do update set sent_on = excluded.sent_on where l.sent_on < excluded.sent_on;
  if not found then return; end if;
  return query select d.endpoint, d.p256dh, d.auth from public.qmb_push_devices d
    where d.account_id = p_account and case p_kind when 'grudge' then d.grudge else d.best end
      and extract(hour from p_now at time zone coalesce(d.zone, 'Australia/Melbourne')) between 9 and 20;
end $$;

-- Hands over the waiting messages whose players are now awake, once each. The sender still goes through qmb_push_claim, which has the last word.
create function public.qmb_push_due(p_now timestamptz default now()) returns table (account_id uuid, kind text)
language sql volatile security invoker set search_path = '' as $$
  delete from public.qmb_push_held x where x.account_id in (
    select h.account_id from public.qmb_push_held h
    where h.held_at > p_now - interval '1 day' and exists (select 1 from public.qmb_push_devices d
      where d.account_id = h.account_id and case h.kind when 'grudge' then d.grudge else d.best end
        and extract(hour from p_now at time zone coalesce(d.zone, 'Australia/Melbourne')) between 9 and 20)
    order by h.held_at limit 50 for update skip locked)
  returning x.account_id, x.kind;
$$;

-- The timer, every quarter of an hour. It only calls qmb-paddock when somebody has a message due, and tells it nothing but "morning".
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create function public.qmb_push_wake(p_now timestamptz default now()) returns boolean
language plpgsql volatile security invoker set search_path = '' as $$
begin
  delete from public.qmb_push_held h where h.held_at <= p_now - interval '1 day';
  delete from cron.job_run_details r where r.end_time < p_now - interval '7 days';
  if not exists (select 1 from public.qmb_push_held h join public.qmb_push_devices d using (account_id)
    where case h.kind when 'grudge' then d.grudge else d.best end
      and extract(hour from p_now at time zone coalesce(d.zone, 'Australia/Melbourne')) between 9 and 20) then return false; end if;
  perform net.http_post(url := 'https://elebvltrvcqqyyjwwydi.supabase.co/functions/v1/qmb-paddock', body := '{"action":"morning"}'::jsonb);
  return true;
end $$;

revoke all on function public.qmb_push_due(timestamptz), public.qmb_push_wake(timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.qmb_push_due(timestamptz) to service_role;
select cron.schedule('qmb-push-morning', '*/15 * * * *', 'select public.qmb_push_wake()');
