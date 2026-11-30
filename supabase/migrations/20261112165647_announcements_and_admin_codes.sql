-- ============ Announcements ============
-- Coaches post short notices (schedule changes and so on) to one or more sports, or to everyone (no sports).
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  body text not null check (length(trim(body)) between 1 and 1000),
  show_until date,                       -- last day it shows; null = until removed
  author_id uuid references public.profiles(id) on delete set null,
  author_name text not null default '',  -- copied at posting time: players can't read coaches' profiles
  created_at timestamptz not null default now()
);
create index announcements_created_idx on public.announcements (created_at desc);
create index announcements_author_idx on public.announcements (author_id);

create table public.announcement_sports (
  announcement_id uuid not null references public.announcements(id) on delete cascade,
  sport_id uuid not null references public.sports(id) on delete restrict,
  primary key (announcement_id, sport_id)
);
create index announcement_sports_sport_idx on public.announcement_sports (sport_id);

alter table public.announcements enable row level security;
alter table public.announcement_sports enable row level security;
revoke all on public.announcements, public.announcement_sports from anon, authenticated;
grant select, delete on public.announcements to authenticated;
grant select on public.announcement_sports to authenticated;

-- You see announcements for everyone, for sports you play or run, and (super user) all of them.
create or replace function private.sees_announcement(p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin()
      or not exists (select 1 from public.announcement_sports s where s.announcement_id = p_id)
      or exists (
        select 1 from public.announcement_sports s
        where s.announcement_id = p_id
          and (exists (select 1 from public.profile_sports ps where ps.profile_id = (select auth.uid()) and ps.sport_id = s.sport_id)
            or exists (select 1 from public.sport_admins sa where sa.profile_id = (select auth.uid()) and sa.sport_id = s.sport_id))
      );
$$;

-- Same rule as workouts: super user, or an admin of every sport it was posted to.
create or replace function private.can_manage_announcement(p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin() or (
    exists (select 1 from public.announcement_sports s where s.announcement_id = p_id)
    and not exists (
      select 1 from public.announcement_sports s
      where s.announcement_id = p_id
        and not exists (select 1 from public.sport_admins sa
                        where sa.sport_id = s.sport_id and sa.profile_id = (select auth.uid()))
    )
  );
$$;
revoke execute on function private.sees_announcement(uuid), private.can_manage_announcement(uuid) from public, anon;
grant execute on function private.sees_announcement(uuid), private.can_manage_announcement(uuid) to authenticated;

create policy "announcements read" on public.announcements for select to authenticated
  using (private.sees_announcement(id));
create policy "announcements delete" on public.announcements for delete to authenticated
  using (private.can_manage_announcement(id));
create policy "announcement_sports read" on public.announcement_sports for select to authenticated
  using (private.sees_announcement(announcement_id));

create or replace function public.post_announcement(p_body text, p_sport_ids uuid[], p_show_until date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_uid uuid := (select auth.uid());
  v_sports uuid[] := coalesce((select array_agg(distinct s) from unnest(p_sport_ids) s where s is not null), '{}');
begin
  if not private.is_any_admin() then
    raise exception 'Only admins can post announcements';
  end if;
  if length(trim(coalesce(p_body, ''))) = 0 then
    raise exception 'Write something to post';
  end if;
  if not private.is_admin() then
    if cardinality(v_sports) = 0 then
      raise exception 'Pick at least one sport for this announcement';
    end if;
    if exists (select 1 from unnest(v_sports) s where not private.admins_sport(s)) then
      raise exception 'You can only post to sports you run';
    end if;
  end if;
  insert into public.announcements (body, show_until, author_id, author_name)
  select trim(p_body), p_show_until, v_uid, coalesce(nullif(trim(p.display_name), ''), 'Coach')
  from public.profiles p where p.id = v_uid
  returning id into v_id;
  insert into public.announcement_sports (announcement_id, sport_id) select v_id, s from unnest(v_sports) s;
  return v_id;
end;
$$;
revoke execute on function public.post_announcement(text, uuid[], date) from public, anon;
grant execute on function public.post_announcement(text, uuid[], date) to authenticated;

-- ============ Sign-in codes for admins ============
-- When on, super users and sport admins get a one-time code by email instead of the instant email-only sign-in.
-- Off until a super user proves the code email arrives (Account screen), so nobody gets locked out.
-- Emergency off switch (SQL editor):  update private.settings set value = 'false' where key = 'admin_sign_in_code';
create table private.settings (
  key text primary key,
  value jsonb not null
);
revoke all on private.settings from public, anon, authenticated;
insert into private.settings (key, value) values ('admin_sign_in_code', 'false');

create or replace function private.admin_code_on()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select value = 'true'::jsonb from private.settings where key = 'admin_sign_in_code'), false);
$$;
revoke execute on function private.admin_code_on() from public, anon, authenticated;

-- Used by the email-login function (service role only).
create or replace function public.sign_in_requires_code(p_email text)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.admin_code_on() and (
    exists (select 1 from private.admin_emails a where a.email = lower(trim(p_email)))
    or exists (
      select 1 from public.profiles p
      where lower(p.email) = lower(trim(p_email))
        and (p.is_admin or exists (select 1 from public.sport_admins sa where sa.profile_id = p.id))
    )
  );
$$;
revoke execute on function public.sign_in_requires_code(text) from public, anon, authenticated;
grant execute on function public.sign_in_requires_code(text) to service_role;

create or replace function public.admin_sign_in_code_status()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.admin_code_on();
$$;
revoke execute on function public.admin_sign_in_code_status() from public, anon;
grant execute on function public.admin_sign_in_code_status() to authenticated;

-- Signs a person out everywhere (their current access token lasts until it expires, at most an hour).
create or replace function private.end_sessions(p_user_id uuid, p_keep_session uuid default null)
returns void language sql security definer set search_path = '' as $$
  delete from auth.sessions where user_id = p_user_id and id is distinct from p_keep_session;
$$;
revoke execute on function private.end_sessions(uuid, uuid) from public, anon, authenticated;

-- Turning codes on signs every admin out of their other phones, so any session someone got by typing an
-- admin's email ends. The super user who turns it on stays signed in on this phone.
create or replace function public.set_admin_sign_in_code(p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_keep uuid := nullif((select auth.jwt()) ->> 'session_id', '')::uuid;
  v_user uuid;
begin
  if not private.is_admin() then
    raise exception 'Only a super user can change this';
  end if;
  update private.settings set value = to_jsonb(p_on) where key = 'admin_sign_in_code';
  if p_on then
    for v_user in
      select p.id from public.profiles p
      where p.is_admin or exists (select 1 from public.sport_admins sa where sa.profile_id = p.id)
    loop
      perform private.end_sessions(v_user, case when v_user = (select auth.uid()) then v_keep end);
    end loop;
  end if;
end;
$$;
revoke execute on function public.set_admin_sign_in_code(boolean) from public, anon;
grant execute on function public.set_admin_sign_in_code(boolean) to authenticated;

-- Someone who becomes an admin while codes are on is signed out, and signs back in with a code.
create or replace function private.on_new_sport_admin()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if private.admin_code_on()
     and not exists (select 1 from public.profiles p where p.id = new.profile_id and p.is_admin)
     and not exists (select 1 from public.sport_admins sa
                     where sa.profile_id = new.profile_id and sa.sport_id <> new.sport_id) then
    perform private.end_sessions(new.profile_id);
  end if;
  return new;
end;
$$;
create trigger sport_admin_added after insert on public.sport_admins
  for each row execute function private.on_new_sport_admin();

create or replace function private.on_new_super_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if private.admin_code_on()
     and new.is_admin and not old.is_admin
     and not exists (select 1 from public.sport_admins sa where sa.profile_id = new.id) then
    perform private.end_sessions(new.id);
  end if;
  return new;
end;
$$;
create trigger super_user_added after update of is_admin on public.profiles
  for each row execute function private.on_new_super_user();
revoke execute on function private.on_new_sport_admin(), private.on_new_super_user() from public, anon, authenticated;
