-- profiles.is_admin now means "super user". Each sport can also have its own admins, assigned by a super user.
create table public.sport_admins (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  sport_id uuid not null references public.sports(id) on delete cascade,
  primary key (profile_id, sport_id)
);
create index sport_admins_sport_idx on public.sport_admins (sport_id);
alter table public.sport_admins enable row level security;
revoke all on public.sport_admins from anon;
create policy "sport_admins read" on public.sport_admins for select to authenticated
  using (profile_id = (select auth.uid()) or (select private.is_admin()));
create policy "sport_admins super insert" on public.sport_admins for insert to authenticated with check ((select private.is_admin()));
create policy "sport_admins super delete" on public.sport_admins for delete to authenticated using ((select private.is_admin()));

-- ---------- helpers ----------
create or replace function private.is_any_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin()
      or exists (select 1 from public.sport_admins sa where sa.profile_id = (select auth.uid()));
$$;

create or replace function private.admins_sport(p_sport_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin()
      or exists (select 1 from public.sport_admins sa where sa.profile_id = (select auth.uid()) and sa.sport_id = p_sport_id);
$$;

-- Super user, or a sport admin who runs every sport on the workout (and it has at least one).
create or replace function private.can_manage_workout(p_workout_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin() or (
    exists (select 1 from public.workout_sports ws where ws.workout_id = p_workout_id)
    and not exists (
      select 1 from public.workout_sports ws
      where ws.workout_id = p_workout_id
        and not exists (select 1 from public.sport_admins sa
                        where sa.sport_id = ws.sport_id and sa.profile_id = (select auth.uid()))
    )
  );
$$;

-- A sport admin can see people in the sports they run.
create or replace function private.coaches_profile(p_profile_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profile_sports ps
    join public.sport_admins sa on sa.sport_id = ps.sport_id
    where ps.profile_id = p_profile_id and sa.profile_id = (select auth.uid())
  );
$$;

revoke execute on function private.is_any_admin(), private.admins_sport(uuid), private.can_manage_workout(uuid), private.coaches_profile(uuid) from public, anon;
grant execute on function private.is_any_admin(), private.admins_sport(uuid), private.can_manage_workout(uuid), private.coaches_profile(uuid) to authenticated;

-- ---------- policies ----------
-- exercise library: any admin
alter policy "exercises admin insert" on public.exercises with check ((select private.is_any_admin()));
alter policy "exercises admin update" on public.exercises using ((select private.is_any_admin())) with check ((select private.is_any_admin()));
alter policy "exercises admin delete" on public.exercises using ((select private.is_any_admin()));

-- workouts: created through create_workout(); edited by whoever can manage them
drop policy "workouts admin insert" on public.workouts;
create policy "workouts super insert" on public.workouts for insert to authenticated with check ((select private.is_admin()));
alter policy "workouts admin update" on public.workouts using (private.can_manage_workout(id)) with check (private.can_manage_workout(id));
alter policy "workouts admin delete" on public.workouts using (private.can_manage_workout(id));

alter policy "workout_exercises admin insert" on public.workout_exercises with check (private.can_manage_workout(workout_id));
alter policy "workout_exercises admin update" on public.workout_exercises using (private.can_manage_workout(workout_id)) with check (private.can_manage_workout(workout_id));
alter policy "workout_exercises admin delete" on public.workout_exercises using (private.can_manage_workout(workout_id));

-- workout_sports: changed through set_workout_sports(); super users may also write directly
drop policy "workout_sports admin insert" on public.workout_sports;
drop policy "workout_sports admin delete" on public.workout_sports;
create policy "workout_sports super insert" on public.workout_sports for insert to authenticated with check ((select private.is_admin()));
create policy "workout_sports super delete" on public.workout_sports for delete to authenticated using ((select private.is_admin()));

-- people
alter policy "profiles read" on public.profiles
  using (id = (select auth.uid()) or (select private.is_admin()) or private.coaches_profile(id));
alter policy "profile_sports read" on public.profile_sports
  using (profile_id = (select auth.uid()) or private.admins_sport(sport_id));
alter policy "profile_sports insert" on public.profile_sports
  with check (profile_id = (select auth.uid()) or (select private.is_admin()));
alter policy "profile_sports delete" on public.profile_sports
  using (profile_id = (select auth.uid()) or (select private.is_admin()));

-- ---------- workout create / sport assignment ----------
create or replace function public.create_workout(p_date date, p_title text, p_notes text, p_sport_ids uuid[])
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_sports uuid[] := coalesce((select array_agg(distinct s) from unnest(p_sport_ids) s where s is not null), '{}');
begin
  if not private.is_any_admin() then
    raise exception 'Only admins can create workouts';
  end if;
  if not private.is_admin() then
    if cardinality(v_sports) = 0 then
      raise exception 'Pick at least one sport for this workout';
    end if;
    if exists (select 1 from unnest(v_sports) s where not private.admins_sport(s)) then
      raise exception 'You can only create workouts for sports you run';
    end if;
  end if;
  insert into public.workouts (scheduled_date, title, notes)
  values (p_date, coalesce(nullif(trim(p_title), ''), 'Workout'), nullif(trim(coalesce(p_notes, '')), ''))
  returning id into v_id;
  insert into public.workout_sports (workout_id, sport_id) select v_id, s from unnest(v_sports) s;
  return v_id;
end;
$$;

create or replace function public.set_workout_sports(p_workout_id uuid, p_sport_ids uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_sports uuid[] := coalesce((select array_agg(distinct s) from unnest(p_sport_ids) s where s is not null), '{}');
begin
  if not private.can_manage_workout(p_workout_id) then
    raise exception 'You can''t change this workout';
  end if;
  if not private.is_admin() then
    if cardinality(v_sports) = 0 then
      raise exception 'Pick at least one sport for this workout';
    end if;
    if exists (select 1 from unnest(v_sports) s where not private.admins_sport(s)) then
      raise exception 'You can only assign sports you run';
    end if;
  end if;
  delete from public.workout_sports where workout_id = p_workout_id;
  insert into public.workout_sports (workout_id, sport_id) select p_workout_id, s from unnest(v_sports) s;
end;
$$;

revoke execute on function public.create_workout(date, text, text, uuid[]), public.set_workout_sports(uuid, uuid[]) from public, anon;
grant execute on function public.create_workout(date, text, text, uuid[]), public.set_workout_sports(uuid, uuid[]) to authenticated;
