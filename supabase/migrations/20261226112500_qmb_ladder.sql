-- The Car Club ladder: every driver who has raced, with their best time in any car, and their cars as last saved so the game can value them.
-- Money comes from the same save as the cars, so a car just bought is never counted twice or missed.
create function public.qmb_paddock_ladder(p_account uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with raced as (
    select r.account_id, min(r.elapsed_time) as best_et, (array_agg(r.car_name order by r.elapsed_time, r.id))[1] as best_car,
      count(*) as races, count(*) filter (where r.won) as wins
    from public.qmb_race_results r group by r.account_id
  ),
  settled as (
    select s.account_id, count(*) filter (where s.won) as won, count(*) filter (where not s.won) as lost from (
      select g.challenger_id as account_id, g.result = 'won' as won from public.qmb_grudges g where g.status = 'done' and g.result <> 'tied'
      union all
      select g.rival_id, g.result = 'lost' from public.qmb_grudges g where g.status = 'done' and g.result <> 'tied'
    ) s group by s.account_id
  )
  select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (
    select a.id, a.display_name as driver, a.id = p_account as you,
      exists (select 1 from public.qmb_friendships f where f.account_id = p_account and f.friend_id = a.id) as friend,
      raced.best_et, raced.best_car, raced.races, raced.wins, coalesce(settled.won, 0) as grudges_won, coalesce(settled.lost, 0) as grudges_lost,
      s.respect, coalesce(s.state_json->'money', to_jsonb(s.money)) as money, s.state_json->'car'->>'id' as car_id,
      case when a.id = p_account or jsonb_typeof(s.state_json->'owned') is distinct from 'array' then '[]'::jsonb else (
        select coalesce(jsonb_agg(jsonb_build_object('id', c->'id', 'trans', c->'trans', 'upgradeStages', c->'upgradeStages', 'issueNames', c->'issueNames',
          'basePower', c->'basePower', 'baseWeight', c->'baseWeight', 'baseGrip', c->'baseGrip', 'basePeak', c->'basePeak', 'baseReliability', c->'baseReliability',
          'sceneValueBase', c->'sceneValueBase', 'tuneFresh', c->'tuneFresh', 'tuneSignature', c->'tuneSignature', 'tuneVariance', c->'tuneVariance',
          'dynoQuality', c->'dynoQuality', 'bestET', c->'bestET')), '[]'::jsonb)
        from (select e.c from jsonb_array_elements(s.state_json->'owned') with ordinality e(c, n) where jsonb_typeof(e.c) = 'object' order by e.n limit 20) o) end as garage
    from raced join public.qmb_accounts a on a.id = raced.account_id join public.qmb_game_saves s on s.account_id = a.id
    left join settled on settled.account_id = a.id
    order by a.id <> p_account, raced.best_et, a.id limit 100) x;
$$;
revoke all on function public.qmb_paddock_ladder(uuid) from public, anon, authenticated;
grant execute on function public.qmb_paddock_ladder(uuid) to service_role;

-- Who can be called out: as before, except that a driver now counts by their best time in any car. Until now, changing cars took a driver off the list.
create or replace function public.qmb_paddock_board(p_account uuid)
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
    select a.id, a.display_name as driver, s.state_json->'car'->>'id' as car_id, s.car_name, s.power, raced.best_et, s.updated_at,
      coalesce(sc.you, 0) as you, coalesce(sc.them, 0) as them,
      exists (select 1 from public.qmb_grudges g where g.challenger_id = p_account and g.rival_id = a.id
        and g.called_on = (now() at time zone 'Australia/Melbourne')::date) as called_today
    from public.qmb_accounts a
    join public.qmb_game_saves s on s.account_id = a.id
    join (select r.account_id, min(r.elapsed_time) as best_et from public.qmb_race_results r group by r.account_id) raced on raced.account_id = a.id
    left join score sc on sc.other = a.id
    where a.id <> p_account and s.state_json->'car'->>'id' is not null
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
