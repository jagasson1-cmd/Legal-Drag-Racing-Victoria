alter table public.qmb_race_results add column if not exists event_id text;
alter table public.qmb_race_results add constraint qmb_race_results_event_id_check check (event_id is null or event_id ~ '^[a-z0-9_]{2,40}$');
create index if not exists idx_qmb_races_created on public.qmb_race_results (created_at desc);

-- Other drivers' best pass per Melbourne day over the last week. Called only by the qmb-paddock edge function.
create or replace function public.qmb_paddock_news(p_account uuid)
returns table (driver text, car_name text, elapsed_time double precision, event_id text, ran_at timestamptz, personal_best boolean, beat_you boolean)
language sql stable security invoker set search_path = ''
as $$
  with mine as (select min(r.elapsed_time) as best from public.qmb_race_results r where r.account_id = p_account),
  passes as (
    select r.*, (r.created_at at time zone 'Australia/Melbourne')::date as d
    from public.qmb_race_results r where r.account_id <> p_account
  ),
  best as (
    select distinct on (p.account_id, p.d) p.* from passes p
    where p.created_at > now() - interval '7 days'
    order by p.account_id, p.d, p.elapsed_time, p.id
  )
  select a.display_name, b.car_name, b.elapsed_time, b.event_id, b.created_at,
    coalesce(b.elapsed_time < prior.best, false),
    coalesce(b.elapsed_time < mine.best and (prior.best is null or prior.best >= mine.best), false)
  from best b
  join public.qmb_accounts a on a.id = b.account_id
  cross join mine
  left join lateral (select min(p.elapsed_time) as best from passes p where p.account_id = b.account_id and p.d < b.d) prior on true
  order by b.created_at desc
  limit 20;
$$;
revoke all on function public.qmb_paddock_news(uuid) from public, anon, authenticated;
grant execute on function public.qmb_paddock_news(uuid) to service_role;
