-- Applied to the shared Supabase project (AKUHS Recruitment) as migration consolidate_manpower_schema.
create schema manpower;
create schema manpower_private;
revoke all on schema manpower, manpower_private from public;

create type manpower.approval_action as enum ('submitted','approved','rejected','returned');
create type manpower.plan_status as enum ('draft','pending_hod','pending_dean','pending_vc','pending_chancellor','pending_hr','approved','rejected','returned');
create type manpower.user_role as enum ('hod','dean','vice_chancellor','chancellor','hr','admin');

create table manpower.departments (id uuid primary key default gen_random_uuid(), name text not null unique, created_at timestamptz not null default now());
create table manpower.profiles (id uuid primary key references auth.users(id) on delete cascade, full_name text, email text, role manpower.user_role not null default 'hod', department_id uuid references manpower.departments(id) on delete set null, created_at timestamptz not null default now());
create table manpower.plans (id uuid primary key default gen_random_uuid(), department_id uuid not null references manpower.departments(id), created_by uuid not null default auth.uid() references manpower.profiles(id), title text not null, plan_year integer not null check (plan_year >= 2000 and plan_year <= 2100), summary text, status manpower.plan_status not null default 'draft', submitted_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), approver_email text);
create table manpower.plan_approvals (id uuid primary key default gen_random_uuid(), plan_id uuid not null references manpower.plans(id) on delete cascade, stage manpower.plan_status not null, action manpower.approval_action not null, comment text, actor_id uuid not null references manpower.profiles(id), created_at timestamptz not null default now(), sent_to_level manpower.user_role, sent_to_email text);
create table manpower.plan_positions (id uuid primary key default gen_random_uuid(), plan_id uuid not null references manpower.plans(id) on delete cascade, position_title text not null, requested_count integer not null check (requested_count > 0), current_manpower integer not null check (current_manpower >= 0), current_workload text not null, expected_workload text not null, justification text not null, sort_order integer not null default 0, created_at timestamptz not null default now());

create index plan_approvals_plan_idx on manpower.plan_approvals (plan_id);
create index plan_approvals_actor_idx on manpower.plan_approvals (actor_id);
create index profiles_department_idx on manpower.profiles (department_id);
create index plan_positions_plan_idx on manpower.plan_positions (plan_id);
create index plans_department_idx on manpower.plans (department_id);
create index plans_created_by_idx on manpower.plans (created_by);
create index plans_status_idx on manpower.plans (status);

-- The source project's on_auth_user_created trigger is deliberately not carried over:
-- in a shared project it would make every app's new users ManPower heads of department.
create function manpower_private.touch_updated_at() returns trigger language plpgsql set search_path to '' as $f$ begin new.updated_at = now(); return new; end $f$;
create function manpower_private.my_role() returns manpower.user_role language sql stable security definer set search_path to '' as $f$ select role from manpower.profiles where id = (select auth.uid()) $f$;
create function manpower_private.my_department() returns uuid language sql stable security definer set search_path to '' as $f$ select department_id from manpower.profiles where id = (select auth.uid()) $f$;
create function manpower_private.my_email() returns text language sql stable security definer set search_path to '' as $f$ select lower(email) from auth.users where id = (select auth.uid()) $f$;
create function manpower_private.has_acted(p_plan uuid) returns boolean language sql stable security definer set search_path to '' as $f$ select exists (select 1 from manpower.plan_approvals where plan_id = p_plan and actor_id = (select auth.uid())) $f$;
create function manpower_private.level_rank(p_level manpower.user_role) returns integer language sql immutable set search_path to '' as $f$ select case p_level when 'hod' then 1 when 'dean' then 2 when 'vice_chancellor' then 3 when 'chancellor' then 4 when 'hr' then 5 end $f$;
create function manpower_private.level_status(p_level manpower.user_role) returns manpower.plan_status language sql immutable set search_path to '' as $f$ select case p_level
  when 'hod' then 'pending_hod'::manpower.plan_status
  when 'dean' then 'pending_dean'::manpower.plan_status
  when 'vice_chancellor' then 'pending_vc'::manpower.plan_status
  when 'chancellor' then 'pending_chancellor'::manpower.plan_status
  when 'hr' then 'pending_hr'::manpower.plan_status end $f$;
create function manpower_private.status_level(p_status manpower.plan_status) returns manpower.user_role language sql immutable set search_path to '' as $f$ select case p_status
  when 'pending_hod' then 'hod'::manpower.user_role
  when 'pending_dean' then 'dean'::manpower.user_role
  when 'pending_vc' then 'vice_chancellor'::manpower.user_role
  when 'pending_chancellor' then 'chancellor'::manpower.user_role
  when 'pending_hr' then 'hr'::manpower.user_role end $f$;

create function manpower.save_plan(p_id uuid, p_title text, p_year integer, p_summary text, p_positions jsonb) returns uuid language plpgsql set search_path to '' as $f$
declare
  v_id uuid := p_id;
begin
  if coalesce(jsonb_array_length(p_positions), 0) = 0 then
    raise exception 'Add at least one position to the plan';
  end if;

  if v_id is null then
    if (select manpower_private.my_department()) is null then
      raise exception 'You are not assigned to a department yet. Ask an administrator.';
    end if;
    insert into manpower.plans (department_id, title, plan_year, summary)
    values ((select manpower_private.my_department()), p_title, p_year, p_summary)
    returning id into v_id;
  else
    update manpower.plans set title = p_title, plan_year = p_year, summary = p_summary
    where id = v_id;
    if not found then
      raise exception 'This plan can no longer be edited';
    end if;
    delete from manpower.plan_positions where plan_id = v_id;
  end if;

  insert into manpower.plan_positions
    (plan_id, position_title, requested_count, current_manpower,
     current_workload, expected_workload, justification, sort_order)
  select v_id, e.val ->> 'position_title', (e.val ->> 'requested_count')::int,
         (e.val ->> 'current_manpower')::int, e.val ->> 'current_workload',
         e.val ->> 'expected_workload', e.val ->> 'justification', e.ord
  from jsonb_array_elements(p_positions) with ordinality as e(val, ord);

  return v_id;
end $f$;

create function manpower.submit_plan(p_plan_id uuid, p_level manpower.user_role, p_email text) returns void language plpgsql security definer set search_path to '' as $f$
declare
  v_plan manpower.plans;
  v_email text := lower(trim(coalesce(p_email, '')));
begin
  select * into v_plan from manpower.plans where id = p_plan_id for update;
  if not found or v_plan.created_by <> (select auth.uid()) then
    raise exception 'Plan not found';
  end if;
  if v_plan.status not in ('draft', 'returned') then
    raise exception 'This plan has already been submitted';
  end if;
  if not exists (select 1 from manpower.plan_positions where plan_id = p_plan_id) then
    raise exception 'Add at least one position before submitting';
  end if;
  if p_level is null or p_level not in ('hod', 'dean', 'vice_chancellor', 'chancellor') then
    raise exception 'Choose Head of Department, Dean, Vice Chancellor or Chancellor as the next level';
  end if;
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Enter a valid email address for the approver';
  end if;
  if v_email = (select manpower_private.my_email()) then
    raise exception 'You cannot send the plan to yourself';
  end if;

  update manpower.plans
  set status = manpower_private.level_status(p_level), approver_email = v_email, submitted_at = now()
  where id = p_plan_id;
  insert into manpower.plan_approvals (plan_id, stage, action, actor_id, sent_to_level, sent_to_email)
  values (p_plan_id, v_plan.status, 'submitted', (select auth.uid()), p_level, v_email);
end $f$;

create function manpower.review_plan(p_plan_id uuid, p_action manpower.approval_action, p_comment text, p_next_level manpower.user_role default null, p_next_email text default null) returns void language plpgsql security definer set search_path to '' as $f$
declare
  v_plan manpower.plans;
  v_me text := (select manpower_private.my_email());
  v_level manpower.user_role;
  v_email text := lower(trim(coalesce(p_next_email, '')));
  v_comment text := nullif(trim(coalesce(p_comment, '')), '');
  v_creator_email text;
begin
  if p_action not in ('approved', 'rejected', 'returned') then
    raise exception 'Invalid action';
  end if;

  select * into v_plan from manpower.plans where id = p_plan_id for update;
  if not found then
    raise exception 'Plan not found';
  end if;

  v_level := manpower_private.status_level(v_plan.status);
  if v_level is null then
    raise exception 'This plan is not awaiting approval';
  end if;
  if v_me is null or v_plan.approver_email is distinct from v_me then
    raise exception 'This plan is not awaiting your approval';
  end if;

  if p_action <> 'approved' then
    if v_comment is null then
      raise exception 'A comment is required when rejecting or returning a plan';
    end if;
    update manpower.plans
    set status = case p_action when 'rejected' then 'rejected'::manpower.plan_status
                               else 'returned'::manpower.plan_status end,
        approver_email = null
    where id = p_plan_id;
    insert into manpower.plan_approvals (plan_id, stage, action, comment, actor_id)
    values (p_plan_id, v_plan.status, p_action, v_comment, (select auth.uid()));
    return;
  end if;

  if v_level = 'hr' then
    update manpower.plans set status = 'approved', approver_email = null where id = p_plan_id;
    insert into manpower.plan_approvals (plan_id, stage, action, comment, actor_id)
    values (p_plan_id, v_plan.status, 'approved', v_comment, (select auth.uid()));
    return;
  end if;

  if p_next_level is null or manpower_private.level_rank(p_next_level) is null
     or manpower_private.level_rank(p_next_level) <= manpower_private.level_rank(v_level) then
    raise exception 'Choose a higher level to forward the plan to';
  end if;
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Enter a valid email address for the next approver';
  end if;
  select lower(email) into v_creator_email from auth.users where id = v_plan.created_by;
  if v_email = v_me or v_email = v_creator_email then
    raise exception 'The next approver cannot be you or the person who prepared the plan';
  end if;

  update manpower.plans
  set status = manpower_private.level_status(p_next_level), approver_email = v_email
  where id = p_plan_id;
  insert into manpower.plan_approvals
    (plan_id, stage, action, comment, actor_id, sent_to_level, sent_to_email)
  values (p_plan_id, v_plan.status, 'approved', v_comment, (select auth.uid()), p_next_level, v_email);
end $f$;

create trigger plans_touch before update on manpower.plans for each row execute function manpower_private.touch_updated_at();

alter table manpower.departments enable row level security;
alter table manpower.profiles enable row level security;
alter table manpower.plans enable row level security;
alter table manpower.plan_approvals enable row level security;
alter table manpower.plan_positions enable row level security;

-- Source policies were "using (true)" for these two; logins are now shared, so require ManPower membership.
create policy departments_read on manpower.departments for select to authenticated using ((select manpower_private.my_role()) is not null);
create policy profiles_read on manpower.profiles for select to authenticated using ((select manpower_private.my_role()) is not null);
create policy departments_admin_insert on manpower.departments for insert to authenticated with check ((select manpower_private.my_role()) = 'admin');
create policy departments_admin_update on manpower.departments for update to authenticated using ((select manpower_private.my_role()) = 'admin') with check ((select manpower_private.my_role()) = 'admin');
create policy departments_admin_delete on manpower.departments for delete to authenticated using ((select manpower_private.my_role()) = 'admin');
create policy profiles_admin_update on manpower.profiles for update to authenticated using ((select manpower_private.my_role()) = 'admin') with check ((select manpower_private.my_role()) = 'admin');
create policy approvals_read on manpower.plan_approvals for select to authenticated using (exists (select 1 from manpower.plans p where p.id = plan_approvals.plan_id));
create policy positions_read on manpower.plan_positions for select to authenticated using (exists (select 1 from manpower.plans p where p.id = plan_positions.plan_id));
create policy positions_insert on manpower.plan_positions for insert to authenticated with check (exists (select 1 from manpower.plans p where p.id = plan_positions.plan_id and p.created_by = (select auth.uid()) and p.status in ('draft','returned')));
create policy positions_update on manpower.plan_positions for update to authenticated using (exists (select 1 from manpower.plans p where p.id = plan_positions.plan_id and p.created_by = (select auth.uid()) and p.status in ('draft','returned'))) with check (exists (select 1 from manpower.plans p where p.id = plan_positions.plan_id and p.created_by = (select auth.uid()) and p.status in ('draft','returned')));
create policy positions_delete on manpower.plan_positions for delete to authenticated using (exists (select 1 from manpower.plans p where p.id = plan_positions.plan_id and p.created_by = (select auth.uid()) and p.status in ('draft','returned')));
create policy plans_read on manpower.plans for select to authenticated using (
  created_by = (select auth.uid())
  or ((select manpower_private.my_role()) = 'hod' and department_id = (select manpower_private.my_department()))
  or ((select manpower_private.my_role()) in ('hr','admin') and status <> 'draft')
  or approver_email = (select manpower_private.my_email())
  or manpower_private.has_acted(id));
create policy plans_delete on manpower.plans for delete to authenticated using (created_by = (select auth.uid()) and status = 'draft');
create policy plans_update on manpower.plans for update to authenticated using (created_by = (select auth.uid()) and status in ('draft','returned')) with check (created_by = (select auth.uid()) and status in ('draft','returned') and department_id = (select manpower_private.my_department()));
create policy plans_insert on manpower.plans for insert to authenticated with check (created_by = (select auth.uid()) and (select manpower_private.my_role()) in ('hod','admin') and department_id = (select manpower_private.my_department()) and status = 'draft');

grant usage on schema manpower to authenticated, service_role;
grant usage on schema manpower_private to authenticated;
grant select, insert, update, delete on all tables in schema manpower to authenticated, service_role;
revoke all on all functions in schema manpower from public;
revoke all on all functions in schema manpower_private from public;
grant execute on all functions in schema manpower to authenticated, service_role;
grant execute on function manpower_private.my_role(), manpower_private.my_department(), manpower_private.my_email(), manpower_private.has_acted(uuid) to authenticated;
