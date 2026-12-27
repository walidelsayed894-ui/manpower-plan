-- Applied to the shared Supabase project (AKUHS Recruitment) as migration manpower_ensure_profile.
-- Replaces the source project's on_auth_user_created trigger. Logins are shared by several
-- apps here, so a ManPower profile is made when a person first opens ManPower, not at sign-up.
create function manpower.ensure_profile() returns void
language plpgsql security definer set search_path to '' as $f$
begin
  insert into manpower.profiles (id, email, full_name, role)
  select u.id, u.email, nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''), 'hod'
  from auth.users u
  where u.id = (select auth.uid())
  on conflict (id) do nothing;
end $f$;
revoke all on function manpower.ensure_profile() from public;
grant execute on function manpower.ensure_profile() to authenticated;
