-- Super users can delete accounts. Deleting removes the sign-in, profile, sports, admin roles and every logged set
-- (all cascade from auth.users). Announcements they posted stay, with their name.

-- What a super user sees before deleting: how much history would go. Counts only, never weights.
create or replace function public.account_summary(p_user_id uuid)
returns table (sets_logged bigint, last_logged date)
language sql stable security definer set search_path = '' as $$
  select count(*), max(s.workout_date)
  from public.set_logs s
  where s.user_id = p_user_id and private.is_admin();
$$;
revoke execute on function public.account_summary(uuid) from public, anon;
grant execute on function public.account_summary(uuid) to authenticated;

create or replace function public.delete_user(p_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'Only a super user can delete accounts';
  end if;
  if p_user_id = (select auth.uid()) then
    raise exception 'You can''t delete your own account here';
  end if;
  if exists (select 1 from public.profiles p where p.id = p_user_id and p.is_admin) then
    raise exception 'Remove their super user access first';
  end if;
  delete from auth.users where id = p_user_id;
  if not found then
    raise exception 'That account no longer exists';
  end if;
end;
$$;
revoke execute on function public.delete_user(uuid) from public, anon;
grant execute on function public.delete_user(uuid) to authenticated;
