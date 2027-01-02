-- Mini game leaderboards, read from each driver's career as last saved online. Nothing new is stored.
-- The You Yangs are a secret: they are only sent to a driver whose own career has been invited.
create function public.qmb_paddock_boards(p_account uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with me as (
    select coalesce((select s.state_json#>>'{specialEventPrestige,youYangs,invited}' = 'true' from public.qmb_game_saves s where s.account_id = p_account), false) as invited
  ),
  found as (
    select a.id, a.display_name as driver, a.id = p_account as you,
      s.state_json#>'{karting,best}' as karting, s.state_json#>'{nats,bests}' as nats, s.state_json#>'{bench,week}' as nev,
      case when me.invited then s.state_json#>'{specialEventPrestige,youYangs}' end as y
    from public.qmb_game_saves s join public.qmb_accounts a on a.id = s.account_id cross join me
  )
  select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (
    select f.id, f.driver, f.you, f.karting, f.nats, f.nev,
      case when f.y is not null then jsonb_build_object(
        'standingKilometre', f.y#>'{best,standingKilometre,time}', 'highSpeed', f.y#>'{best,highSpeed,peakSpeed}', 'acceleration', f.y#>'{best,acceleration,zeroTo200}',
        'cars', case when jsonb_typeof(f.y->'carRecords') = 'object' then (
          select coalesce(jsonb_agg(jsonb_build_object('id', c.v->'carId', 'standingKilometre', c.v#>'{best,standingKilometre,time}',
            'highSpeed', c.v#>'{best,highSpeed,peakSpeed}', 'acceleration', c.v#>'{best,acceleration,zeroTo200}')), '[]'::jsonb)
          from (select e.value as v from jsonb_each(f.y->'carRecords') e where jsonb_typeof(e.value) = 'object' limit 60) c) else '[]'::jsonb end) end as yangs
    from found f
    where f.you or jsonb_typeof(f.karting) = 'object' or jsonb_typeof(f.nats) = 'object' or jsonb_typeof(f.nev) = 'object' or jsonb_typeof(f.y#>'{best}') = 'object'
    order by not f.you, f.id limit 200) x;
$$;
revoke all on function public.qmb_paddock_boards(uuid) from public, anon, authenticated;
grant execute on function public.qmb_paddock_boards(uuid) to service_role;

-- The ladder now ranks power, so it also says which older cars have had fuel injection fitted. Otherwise unchanged.
create or replace function public.qmb_paddock_ladder(p_account uuid) returns jsonb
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
          'dynoQuality', c->'dynoQuality', 'bestET', c->'bestET', 'efi', c->'efi')), '[]'::jsonb)
        from (select e.c from jsonb_array_elements(s.state_json->'owned') with ordinality e(c, n) where jsonb_typeof(e.c) = 'object' order by e.n limit 20) o) end as garage
    from raced join public.qmb_accounts a on a.id = raced.account_id join public.qmb_game_saves s on s.account_id = a.id
    left join settled on settled.account_id = a.id
    order by a.id <> p_account, raced.best_et, a.id limit 100) x;
$$;
