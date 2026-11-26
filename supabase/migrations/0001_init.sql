-- ManPower Plan: schema, row level security and workflow functions

create schema if not exists private;

create type public.user_role as enum ('hod', 'dean', 'vice_chancellor', 'chancellor', 'hr', 'admin');
create type public.plan_status as enum (
  'draft', 'pending_dean', 'pending_vc', 'pending_chancellor', 'pending_hr',
  'approved', 'rejected', 'returned'
);
create type public.approval_action as enum ('submitted', 'approved', 'rejected', 'returned');

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  email text,
  role public.user_role not null default 'hod',
  department_id uuid references public.departments (id) on delete set null,
  created_at timestamptz not null default now()
);
create index profiles_department_idx on public.profiles (department_id);

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments (id),
  created_by uuid not null default auth.uid() references public.profiles (id),
  title text not null,
  plan_year int not null check (plan_year between 2000 and 2100),
  summary text,
  status public.plan_status not null default 'draft',
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index plans_department_idx on public.plans (department_id);
create index plans_created_by_idx on public.plans (created_by);
create index plans_status_idx on public.plans (status);

create table public.plan_positions (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete cascade,
  position_title text not null,
  requested_count int not null check (requested_count > 0),
  current_manpower int not null check (current_manpower >= 0),
  current_workload text not null,
  expected_workload text not null,
  justification text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index plan_positions_plan_idx on public.plan_positions (plan_id);

create table public.plan_approvals (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete cascade,
  stage public.plan_status not null,
  action public.approval_action not null,
  comment text,
  actor_id uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);
create index plan_approvals_plan_idx on public.plan_approvals (plan_id);
create index plan_approvals_actor_idx on public.plan_approvals (actor_id);

-- Helpers (security definer so policies on profiles do not recurse)
create function private.my_role() returns public.user_role
language sql stable security definer set search_path = ''
as $$ select role from public.profiles where id = (select auth.uid()) $$;

create function private.my_department() returns uuid
language sql stable security definer set search_path = ''
as $$ select department_id from public.profiles where id = (select auth.uid()) $$;

grant usage on schema private to authenticated;
revoke execute on all functions in schema private from public;
grant execute on function private.my_role(), private.my_department() to authenticated;

-- New auth user -> profile. The very first user becomes the admin.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    case when exists (select 1 from public.profiles) then 'hod'::public.user_role
         else 'admin'::public.user_role end
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function private.handle_new_user();

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = ''
as $$ begin new.updated_at = now(); return new; end $$;

create trigger plans_touch before update on public.plans
for each row execute function private.touch_updated_at();

-- Row level security
alter table public.departments enable row level security;
alter table public.profiles enable row level security;
alter table public.plans enable row level security;
alter table public.plan_positions enable row level security;
alter table public.plan_approvals enable row level security;

create policy departments_read on public.departments for select to authenticated using (true);
create policy departments_admin_insert on public.departments for insert to authenticated
  with check ((select private.my_role()) = 'admin');
create policy departments_admin_update on public.departments for update to authenticated
  using ((select private.my_role()) = 'admin') with check ((select private.my_role()) = 'admin');
create policy departments_admin_delete on public.departments for delete to authenticated
  using ((select private.my_role()) = 'admin');

create policy profiles_read on public.profiles for select to authenticated using (true);
create policy profiles_admin_update on public.profiles for update to authenticated
  using ((select private.my_role()) = 'admin') with check ((select private.my_role()) = 'admin');

create policy plans_read on public.plans for select to authenticated using (
  created_by = (select auth.uid())
  or ((select private.my_role()) = 'hod' and department_id = (select private.my_department()))
  or ((select private.my_role()) in ('dean', 'vice_chancellor', 'chancellor', 'hr', 'admin') and status <> 'draft')
);
create policy plans_insert on public.plans for insert to authenticated with check (
  created_by = (select auth.uid())
  and (select private.my_role()) in ('hod', 'admin')
  and department_id = (select private.my_department())
  and status = 'draft'
);
create policy plans_update on public.plans for update to authenticated
  using (created_by = (select auth.uid()) and status in ('draft', 'returned'))
  with check (
    created_by = (select auth.uid())
    and status in ('draft', 'returned')
    and department_id = (select private.my_department())
  );
create policy plans_delete on public.plans for delete to authenticated
  using (created_by = (select auth.uid()) and status = 'draft');

create policy positions_read on public.plan_positions for select to authenticated
  using (exists (select 1 from public.plans p where p.id = plan_id));
create policy positions_insert on public.plan_positions for insert to authenticated
  with check (exists (select 1 from public.plans p where p.id = plan_id
    and p.created_by = (select auth.uid()) and p.status in ('draft', 'returned')));
create policy positions_update on public.plan_positions for update to authenticated
  using (exists (select 1 from public.plans p where p.id = plan_id
    and p.created_by = (select auth.uid()) and p.status in ('draft', 'returned')))
  with check (exists (select 1 from public.plans p where p.id = plan_id
    and p.created_by = (select auth.uid()) and p.status in ('draft', 'returned')));
create policy positions_delete on public.plan_positions for delete to authenticated
  using (exists (select 1 from public.plans p where p.id = plan_id
    and p.created_by = (select auth.uid()) and p.status in ('draft', 'returned')));

-- The approval trail is written only by the workflow functions below.
create policy approvals_read on public.plan_approvals for select to authenticated
  using (exists (select 1 from public.plans p where p.id = plan_id));

-- Save a plan and its positions in one transaction (runs with the caller's rights).
create function public.save_plan(
  p_id uuid, p_title text, p_year int, p_summary text, p_positions jsonb
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_id uuid := p_id;
begin
  if coalesce(jsonb_array_length(p_positions), 0) = 0 then
    raise exception 'Add at least one position to the plan';
  end if;

  if v_id is null then
    if (select private.my_department()) is null then
      raise exception 'You are not assigned to a department yet. Ask an administrator.';
    end if;
    insert into public.plans (department_id, title, plan_year, summary)
    values ((select private.my_department()), p_title, p_year, p_summary)
    returning id into v_id;
  else
    update public.plans set title = p_title, plan_year = p_year, summary = p_summary
    where id = v_id;
    if not found then
      raise exception 'This plan can no longer be edited';
    end if;
    delete from public.plan_positions where plan_id = v_id;
  end if;

  insert into public.plan_positions
    (plan_id, position_title, requested_count, current_manpower,
     current_workload, expected_workload, justification, sort_order)
  select v_id, x.position_title, x.requested_count, x.current_manpower,
         x.current_workload, x.expected_workload, x.justification, x.ord
  from jsonb_to_recordset(p_positions) with ordinality as x(
    position_title text, requested_count int, current_manpower int,
    current_workload text, expected_workload text, justification text, ord bigint);

  return v_id;
end $$;

-- Head of Department submits a draft / returned plan to the Dean.
create function public.submit_plan(p_plan_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_plan public.plans;
begin
  select * into v_plan from public.plans where id = p_plan_id for update;
  if not found or v_plan.created_by <> (select auth.uid()) then
    raise exception 'Plan not found';
  end if;
  if v_plan.status not in ('draft', 'returned') then
    raise exception 'This plan has already been submitted';
  end if;
  if not exists (select 1 from public.plan_positions where plan_id = p_plan_id) then
    raise exception 'Add at least one position before submitting';
  end if;

  update public.plans set status = 'pending_dean', submitted_at = now() where id = p_plan_id;
  insert into public.plan_approvals (plan_id, stage, action, actor_id)
  values (p_plan_id, v_plan.status, 'submitted', (select auth.uid()));
end $$;

-- Dean -> Vice Chancellor -> Chancellor -> HR. Each can approve, reject or return.
create function public.review_plan(
  p_plan_id uuid, p_action public.approval_action, p_comment text
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_plan public.plans;
  v_role public.user_role := (select private.my_role());
  v_required public.user_role;
  v_next public.plan_status;
begin
  if p_action not in ('approved', 'rejected', 'returned') then
    raise exception 'Invalid action';
  end if;

  select * into v_plan from public.plans where id = p_plan_id for update;
  if not found then
    raise exception 'Plan not found';
  end if;

  case v_plan.status
    when 'pending_dean' then v_required := 'dean'; v_next := 'pending_vc';
    when 'pending_vc' then v_required := 'vice_chancellor'; v_next := 'pending_chancellor';
    when 'pending_chancellor' then v_required := 'chancellor'; v_next := 'pending_hr';
    when 'pending_hr' then v_required := 'hr'; v_next := 'approved';
    else raise exception 'This plan is not awaiting approval';
  end case;

  if v_role is distinct from v_required then
    raise exception 'This plan is not awaiting your approval';
  end if;

  if p_action <> 'approved' and nullif(trim(coalesce(p_comment, '')), '') is null then
    raise exception 'A comment is required when rejecting or returning a plan';
  end if;

  update public.plans
  set status = case p_action
    when 'approved' then v_next
    when 'rejected' then 'rejected'::public.plan_status
    else 'returned'::public.plan_status end
  where id = p_plan_id;

  insert into public.plan_approvals (plan_id, stage, action, comment, actor_id)
  values (p_plan_id, v_plan.status, p_action, nullif(trim(coalesce(p_comment, '')), ''), (select auth.uid()));
end $$;

revoke execute on function public.save_plan(uuid, text, int, text, jsonb) from public, anon;
revoke execute on function public.submit_plan(uuid) from public, anon;
revoke execute on function public.review_plan(uuid, public.approval_action, text) from public, anon;
grant execute on function public.save_plan(uuid, text, int, text, jsonb) to authenticated;
grant execute on function public.submit_plan(uuid) to authenticated;
grant execute on function public.review_plan(uuid, public.approval_action, text) to authenticated;
