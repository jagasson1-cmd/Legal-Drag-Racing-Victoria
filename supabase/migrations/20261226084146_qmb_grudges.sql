-- One row per call-out: the challenger races the rival's car as it was when they were called out.
create table public.qmb_grudges (
  id uuid primary key default gen_random_uuid(),
  challenger_id uuid not null references public.qmb_accounts(id) on delete cascade,
  rival_id uuid not null references public.qmb_accounts(id) on delete cascade,
  rival_car jsonb not null check (pg_column_size(rival_car) <= 8000),
  called_on date not null default ((now() at time zone 'Australia/Melbourne')::date),
  created_at timestamptz not null default now(),
  status text not null default 'open' check (status in ('open','done','expired')),
  result text check (result in ('won','lost','tied')),
  challenger_et double precision check (challenger_et between 5 and 40),
  rival_et double precision check (rival_et between 5 and 40),
  margin double precision check (margin between 0 and 40),
  event_id text check (event_id ~ '^[a-z0-9_]{2,40}$'),
  line text check (line ~ '^[a-z_]{2,20}$'),
  ran_at timestamptz,
  seen_by_rival boolean not null default false,
  check (challenger_id <> rival_id),
  check ((status = 'done') = (result is not null)),
  unique (challenger_id, rival_id, called_on)
);
comment on table public.qmb_grudges is 'Street to Strip grudge races. Reached only through the qmb-paddock edge function.';
comment on column public.qmb_grudges.result is 'From the challenger''s side.';
create unique index qmb_grudges_one_open on public.qmb_grudges (challenger_id, rival_id) where status = 'open';
create index qmb_grudges_rival on public.qmb_grudges (rival_id, status);
alter table public.qmb_grudges enable row level security;
revoke all on public.qmb_grudges from anon, authenticated;

-- Everything the Start Line needs in one call. Results are given from the reader's side.
create function public.qmb_paddock_board(p_account uuid)
returns jsonb language sql stable security invoker set search_path = ''
as $$
  with done as (
    select case when g.challenger_id = p_account then g.rival_id else g.challenger_id end as other,
      case when g.result = 'tied' then null else (g.result = 'won') = (g.challenger_id = p_account) end as i_won
    from public.qmb_grudges g
    where g.status = 'done' and p_account in (g.challenger_id, g.rival_id)
  ),
  score as (select d.other, count(*) filter (where d.i_won) as you, count(*) filter (where not d.i_won) as them from done d group by d.other),
  drivers as (
    select a.id, a.display_name as driver, s.state_json->'car'->>'id' as car_id, s.car_name, s.power, s.best_et, s.updated_at,
      coalesce(sc.you, 0) as you, coalesce(sc.them, 0) as them,
      exists (select 1 from public.qmb_grudges g where g.challenger_id = p_account and g.rival_id = a.id
        and g.called_on = (now() at time zone 'Australia/Melbourne')::date) as called_today
    from public.qmb_accounts a
    join public.qmb_game_saves s on s.account_id = a.id
    left join score sc on sc.other = a.id
    where a.id <> p_account and s.best_et is not null and s.state_json->'car'->>'id' is not null
    order by a.last_seen_at desc nulls last
    limit 50
  ),
  waiting as (
    select g.id, g.rival_id, a.display_name as driver, g.rival_car as car, g.created_at
    from public.qmb_grudges g join public.qmb_accounts a on a.id = g.rival_id
    where g.challenger_id = p_account and g.status = 'open' and g.created_at > now() - interval '14 days'
    order by g.created_at limit 5
  ),
  results as (
    select g.id, g.challenger_id as driver_id, a.display_name as driver,
      case g.result when 'won' then 'lost' when 'lost' then 'won' else 'tied' end as result,
      g.margin, g.line, g.rival_car->>'id' as car_id, g.ran_at
    from public.qmb_grudges g join public.qmb_accounts a on a.id = g.challenger_id
    where g.rival_id = p_account and g.status = 'done' and not g.seen_by_rival and g.ran_at > now() - interval '30 days'
    order by g.ran_at desc limit 10
  )
  select jsonb_build_object(
    'news', coalesce((select jsonb_agg(to_jsonb(n)) from public.qmb_paddock_news(p_account) n), '[]'::jsonb),
    'drivers', coalesce((select jsonb_agg(to_jsonb(d)) from drivers d), '[]'::jsonb),
    'open', coalesce((select jsonb_agg(to_jsonb(w)) from waiting w), '[]'::jsonb),
    'results', coalesce((select jsonb_agg(to_jsonb(r)) from results r), '[]'::jsonb));
$$;
revoke all on function public.qmb_paddock_board(uuid) from public, anon, authenticated;
grant execute on function public.qmb_paddock_board(uuid) to service_role;
