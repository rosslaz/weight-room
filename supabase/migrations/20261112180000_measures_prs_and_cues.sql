-- ============ What each exercise measures ============
-- measure: what you count each set (reps, time held, distance covered).
-- loaded: whether you also log a weight. Weight x reps = ('reps', true); a plank = ('time', false);
-- a farmer's carry = ('distance', true).
alter table public.exercises
  add column measure text not null default 'reps' check (measure in ('reps', 'time', 'distance')),
  add column loaded boolean not null default true,
  add column distance_unit text not null default 'yd' check (distance_unit in ('yd', 'm')),
  -- How-to for athletes
  add column video_url text check (video_url is null or (video_url ~* '^https?://[^\s]+$' and length(video_url) <= 500)),
  add column cues text check (cues is null or length(cues) <= 600);

alter table public.set_logs
  add column seconds int check (seconds between 0 and 36000),
  add column distance numeric(8,2) check (distance >= 0 and distance <= 100000);

-- The starter exercises that aren't weight x reps.
update public.exercises set loaded = false
where lower(name) in ('single-leg glute bridge', 'single-leg calf raise', 'box jump', 'nordic hamstring curl', 'push-up',
                      'pull-up', 'inverted row', 'dead bug', 'hanging knee raise', 'pallof press');
update public.exercises set measure = 'time', loaded = false
where lower(name) in ('plank', 'side plank', 'copenhagen plank');
update public.exercises set measure = 'distance', loaded = true, distance_unit = 'm'
where lower(name) in ('farmer''s carry', 'suitcase carry');

-- ============ Last time's sets: now with time and distance ============
drop function public.previous_sets(uuid[], date);
create function public.previous_sets(p_exercise_ids uuid[], p_before date)
returns table (exercise_id uuid, workout_date date, set_number int, weight numeric, reps int, seconds int, distance numeric)
language sql stable security invoker set search_path = ''
as $$
  with latest as (
    select distinct on (sl.exercise_id) sl.exercise_id, sl.workout_date, sl.workout_exercise_id
    from public.set_logs sl
    where sl.user_id = (select auth.uid())
      and sl.exercise_id = any(p_exercise_ids)
      and sl.workout_date < p_before
      and (sl.weight is not null or sl.reps is not null or sl.seconds is not null or sl.distance is not null)
    order by sl.exercise_id, sl.workout_date desc, sl.updated_at desc
  )
  select sl.exercise_id, sl.workout_date, sl.set_number, sl.weight, sl.reps, sl.seconds, sl.distance
  from public.set_logs sl
  join latest l
    on l.exercise_id = sl.exercise_id
   and l.workout_date = sl.workout_date
   and l.workout_exercise_id is not distinct from sl.workout_exercise_id
  where sl.user_id = (select auth.uid())
  order by sl.exercise_id, sl.set_number;
$$;
revoke execute on function public.previous_sets(uuid[], date) from public, anon;
grant execute on function public.previous_sets(uuid[], date) to authenticated;

-- ============ Personal bests before a date (for PRs) ============
-- Estimated max uses the Epley formula on sets of 2-12 reps; a single counts as itself.
create or replace function public.my_bests(p_exercise_ids uuid[], p_before date)
returns table (exercise_id uuid, best_weight numeric, best_e1rm numeric, best_reps int, best_seconds int, best_distance numeric)
language sql stable security invoker set search_path = ''
as $$
  select sl.exercise_id,
         max(sl.weight),
         max(case when sl.weight > 0 and sl.reps = 1 then sl.weight
                  when sl.weight > 0 and sl.reps between 2 and 12 then round(sl.weight * (1 + sl.reps / 30.0), 1) end),
         max(sl.reps),
         max(sl.seconds),
         max(sl.distance)
  from public.set_logs sl
  where sl.user_id = (select auth.uid())
    and sl.exercise_id = any(p_exercise_ids)
    and sl.workout_date < p_before
  group by sl.exercise_id;
$$;
revoke execute on function public.my_bests(uuid[], date) from public, anon;
grant execute on function public.my_bests(uuid[], date) to authenticated;

-- ============ History list: the right number for each kind of exercise ============
drop function public.my_exercise_summary();
create function public.my_exercise_summary()
returns table (
  exercise_id uuid, name text, measure text, loaded boolean, distance_unit text,
  sessions bigint, last_date date,
  best_weight numeric, last_top_weight numeric,
  best_reps int, last_top_reps int,
  best_seconds int, last_top_seconds int,
  best_distance numeric, last_top_distance numeric
)
language sql stable security invoker set search_path = ''
as $$
  with mine as (
    select sl.exercise_id, sl.workout_date,
           max(sl.weight) as w, max(sl.reps) as r, max(sl.seconds) as s, max(sl.distance) as d
    from public.set_logs sl
    where sl.user_id = (select auth.uid())
      and (sl.weight is not null or sl.reps is not null or sl.seconds is not null or sl.distance is not null)
    group by sl.exercise_id, sl.workout_date
  )
  select m.exercise_id, e.name, e.measure, e.loaded, e.distance_unit,
         count(*), max(m.workout_date),
         max(m.w), (array_agg(m.w order by m.workout_date desc))[1],
         max(m.r), (array_agg(m.r order by m.workout_date desc))[1],
         max(m.s), (array_agg(m.s order by m.workout_date desc))[1],
         max(m.d), (array_agg(m.d order by m.workout_date desc))[1]
  from mine m
  join public.exercises e on e.id = m.exercise_id
  group by m.exercise_id, e.name, e.measure, e.loaded, e.distance_unit
  order by max(m.workout_date) desc, e.name;
$$;
revoke execute on function public.my_exercise_summary() from public, anon;
grant execute on function public.my_exercise_summary() to authenticated;
