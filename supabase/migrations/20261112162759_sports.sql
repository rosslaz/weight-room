-- Sports: people pick theirs; workouts are for one or more sports (none = everyone).
create table public.sports (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0 and length(name) <= 40),
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index sports_name_unique on public.sports (lower(trim(name)));
insert into public.sports (name) values ('Soccer'), ('Football'), ('Powerlifting');

create table public.profile_sports (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  sport_id uuid not null references public.sports(id) on delete cascade,
  primary key (profile_id, sport_id)
);
create index profile_sports_sport_idx on public.profile_sports (sport_id);

create table public.workout_sports (
  workout_id uuid not null references public.workouts(id) on delete cascade,
  sport_id uuid not null references public.sports(id) on delete restrict,
  primary key (workout_id, sport_id)
);
create index workout_sports_sport_idx on public.workout_sports (sport_id);

alter table public.sports enable row level security;
alter table public.profile_sports enable row level security;
alter table public.workout_sports enable row level security;
revoke all on public.sports, public.profile_sports, public.workout_sports from anon;

-- sports: everyone signed in reads; admins manage
create policy "sports read" on public.sports for select to authenticated using (true);
create policy "sports admin insert" on public.sports for insert to authenticated with check ((select private.is_admin()));
create policy "sports admin update" on public.sports for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "sports admin delete" on public.sports for delete to authenticated using ((select private.is_admin()));

-- profile_sports: you manage your own; admins see and manage everyone's
create policy "profile_sports read" on public.profile_sports for select to authenticated
  using (profile_id = (select auth.uid()) or (select private.is_admin()));
create policy "profile_sports insert" on public.profile_sports for insert to authenticated
  with check (profile_id = (select auth.uid()) or (select private.is_admin()));
create policy "profile_sports delete" on public.profile_sports for delete to authenticated
  using (profile_id = (select auth.uid()) or (select private.is_admin()));

-- workout_sports: everyone signed in reads (the app shows each person their sports' workouts); admins manage
create policy "workout_sports read" on public.workout_sports for select to authenticated using (true);
create policy "workout_sports admin insert" on public.workout_sports for insert to authenticated with check ((select private.is_admin()));
create policy "workout_sports admin delete" on public.workout_sports for delete to authenticated using ((select private.is_admin()));
