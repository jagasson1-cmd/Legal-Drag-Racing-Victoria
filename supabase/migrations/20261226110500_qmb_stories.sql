-- Paddock stories: one row the first time a driver does something special. Only a code is kept; the wording is in js/systems/stories.js.
create table public.qmb_stories (
  id bigint generated always as identity primary key,
  account_id uuid not null references public.qmb_accounts(id) on delete cascade,
  code text not null check (code ~ '^(pass_(9|10|11|12|13)|grudge_3|willowbank_win|yangs_(invite|250|275|300|350)|avalon_(invite|3|4|5)|legend_(xyfalcongt|chargere49|toranaslr5000|r34gtr|r32gtr|toyota2000gt))$'),
  car_id text check (car_id ~ '^[a-z0-9_]{2,40}$'),
  created_at timestamptz not null default now(),
  unique (account_id, code)
);
create index qmb_stories_created on public.qmb_stories (created_at);
alter table public.qmb_stories enable row level security;
revoke all on public.qmb_stories from public, anon, authenticated;

-- A first pass in the 13s or quicker, and a first win at Willowbank. A driver who has already been that quick is not news.
create function public.qmb_story_race(p_account uuid, p_race bigint, p_car text) returns void
language sql volatile security invoker set search_path = '' as $$
  with race as (select r.elapsed_time as et, r.won, r.event_id from public.qmb_race_results r where r.id = p_race and r.account_id = p_account),
  prior as (select min(r.elapsed_time) as best from public.qmb_race_results r where r.account_id = p_account and r.id < p_race)
  insert into public.qmb_stories (account_id, code, car_id)
  select p_account, 'pass_' || floor(race.et)::int, p_car from race cross join prior
    where floor(race.et) between 9 and 13 and (prior.best is null or floor(prior.best) > floor(race.et))
  union all
  select p_account, 'willowbank_win', p_car from race where race.won and race.event_id = 'willowbank_shootout'
    and not exists (select 1 from public.qmb_race_results r where r.account_id = p_account and r.id < p_race and r.won and r.event_id = 'willowbank_shootout')
  on conflict do nothing;
$$;

-- Three grudge wins in a row for the driver who did the calling out.
create function public.qmb_story_grudge(p_account uuid) returns void
language sql volatile security invoker set search_path = '' as $$
  insert into public.qmb_stories (account_id, code)
  select p_account, 'grudge_3' where (select count(*) = 3 and bool_and(l.result = 'won') from (
    select g.result from public.qmb_grudges g where g.challenger_id = p_account and g.status = 'done' order by g.ran_at desc limit 3) l)
  on conflict do nothing;
$$;

-- The last week of everyone else's.
create function public.qmb_paddock_stories(p_account uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (
    select s.id, s.account_id as driver_id, a.display_name as driver, s.code, s.car_id, s.created_at as at
    from public.qmb_stories s join public.qmb_accounts a on a.id = s.account_id
    where s.account_id <> p_account and s.created_at > now() - interval '7 days'
    order by s.id desc limit 20) x;
$$;
revoke all on function public.qmb_story_race(uuid, bigint, text), public.qmb_story_grudge(uuid), public.qmb_paddock_stories(uuid) from public, anon, authenticated;
grant execute on function public.qmb_story_race(uuid, bigint, text), public.qmb_story_grudge(uuid), public.qmb_paddock_stories(uuid) to service_role;
