-- Resource planning: two organizations with departments and sub-departments, costed staff
-- posts, and other resources (equipment, supplies, IT, training ...) next to the posts.
-- Additive: the previous version of the app keeps working on this schema.

-- 1. Organizations and sub-departments ---------------------------------------
alter table public.departments
  add column org text not null default 'AKUHS' check (org in ('AKH', 'AKUHS')),
  add column parent_id uuid references public.departments (id) on delete restrict;
create index departments_parent_idx on public.departments (parent_id);

-- Names are unique within their organization and parent, not across the whole list.
alter table public.departments drop constraint departments_name_key;
create unique index departments_name_key on public.departments (org, parent_id, lower(name))
  nulls not distinct;

create function private.check_department() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_parent public.departments;
begin
  if new.parent_id is not null then
    select * into v_parent from public.departments where id = new.parent_id;
    if v_parent.parent_id is not null or new.parent_id = new.id then
      raise exception 'A sub-department must belong to a department';
    end if;
    if v_parent.org <> new.org then
      raise exception 'A sub-department must be in the same organization as its department';
    end if;
  end if;
  if tg_op = 'UPDATE' and (new.org <> old.org or new.parent_id is distinct from old.parent_id)
     and exists (select 1 from public.departments where parent_id = new.id) then
    raise exception 'Move or remove the sub-departments first';
  end if;
  return new;
end $$;
create trigger departments_check before insert or update on public.departments
for each row execute function private.check_department();

-- 2. Costs and priority on staff posts, and the other resources -----------------
alter table public.plan_positions
  add column unit_cost numeric(14, 2) not null default 0 check (unit_cost >= 0),
  add column priority text not null default 'Important'
    check (priority in ('Essential', 'Important', 'Desirable'));

create table public.plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete cascade,
  category text not null check (category in (
    'Medical equipment', 'Non-medical equipment', 'Consumables & supplies', 'IT & software',
    'Training & education', 'Facilities & renovation', 'Services & contracts', 'Other')),
  item text not null check (trim(item) <> ''),
  details text not null default '',
  quantity int not null check (quantity > 0),
  unit_cost numeric(14, 2) not null default 0 check (unit_cost >= 0),
  priority text not null default 'Important'
    check (priority in ('Essential', 'Important', 'Desirable')),
  justification text not null default '',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index plan_items_plan_idx on public.plan_items (plan_id);

alter table public.plan_items enable row level security;
revoke all on public.plan_items from anon;
grant select, insert, update, delete on public.plan_items to authenticated;

create policy items_read on public.plan_items for select to authenticated
  using (exists (select 1 from public.plans p where p.id = plan_id));
create policy items_insert on public.plan_items for insert to authenticated
  with check (exists (select 1 from public.plans p where p.id = plan_id
    and p.created_by = (select auth.uid()) and p.status in ('draft', 'returned')));
create policy items_update on public.plan_items for update to authenticated
  using (exists (select 1 from public.plans p where p.id = plan_id
    and p.created_by = (select auth.uid()) and p.status in ('draft', 'returned')))
  with check (exists (select 1 from public.plans p where p.id = plan_id
    and p.created_by = (select auth.uid()) and p.status in ('draft', 'returned')));
create policy items_delete on public.plan_items for delete to authenticated
  using (exists (select 1 from public.plans p where p.id = plan_id
    and p.created_by = (select auth.uid()) and p.status in ('draft', 'returned')));

-- 3. Who plans for which unit ----------------------------------------------------
-- A head linked to a department also covers its sub-departments; a head linked to a
-- sub-department covers only that one.
create function private.in_my_units(p_department uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (
  select 1 from public.departments d
  where d.id = p_department
    and (select private.my_department()) in (d.id, d.parent_id)) $$;

create function private.can_plan_for(p_department uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select case (select private.my_role())
  when 'admin' then true
  when 'hod' then private.in_my_units(p_department)
  else false end $$;

revoke execute on function private.check_department(), private.in_my_units(uuid),
  private.can_plan_for(uuid) from public;
grant execute on function private.in_my_units(uuid), private.can_plan_for(uuid) to authenticated;

drop policy plans_read on public.plans;
create policy plans_read on public.plans for select to authenticated using (
  created_by = (select auth.uid())
  or ((select private.my_role()) = 'hod' and private.in_my_units(department_id))
  or ((select private.my_role()) in ('hr', 'admin') and status <> 'draft')
  or approver_email = (select private.my_email())
  or private.has_acted(id)
);
drop policy plans_insert on public.plans;
create policy plans_insert on public.plans for insert to authenticated with check (
  created_by = (select auth.uid()) and status = 'draft' and private.can_plan_for(department_id)
);
drop policy plans_update on public.plans;
create policy plans_update on public.plans for update to authenticated
  using (created_by = (select auth.uid()) and status in ('draft', 'returned'))
  with check (
    created_by = (select auth.uid()) and status in ('draft', 'returned')
    and private.can_plan_for(department_id)
  );

-- 4. Workflow functions ------------------------------------------------------------
-- p_items = null (the previous app version) leaves the plan's other resources unchanged.
drop function public.save_plan(uuid, text, int, text, jsonb);
create function public.save_plan(
  p_id uuid, p_title text, p_year int, p_summary text, p_positions jsonb,
  p_items jsonb default null, p_department_id uuid default null
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_id uuid := p_id;
  v_department uuid := coalesce(p_department_id, (select private.my_department()));
begin
  if coalesce(jsonb_array_length(p_positions), 0) + coalesce(jsonb_array_length(p_items), 0) = 0 then
    raise exception 'Add at least one position or resource to the plan';
  end if;

  if v_id is null then
    if v_department is null then
      raise exception 'You are not assigned to a department yet. Ask an administrator.';
    end if;
    if not (select private.can_plan_for(v_department)) then
      raise exception 'You can only plan for your own department';
    end if;
    insert into public.plans (department_id, title, plan_year, summary)
    values (v_department, p_title, p_year, p_summary)
    returning id into v_id;
  else
    update public.plans
    set title = p_title, plan_year = p_year, summary = p_summary,
        department_id = coalesce(p_department_id, department_id)
    where id = v_id;
    if not found then
      raise exception 'This plan can no longer be edited';
    end if;
    delete from public.plan_positions where plan_id = v_id;
    if p_items is not null then
      delete from public.plan_items where plan_id = v_id;
    end if;
  end if;

  insert into public.plan_positions
    (plan_id, position_title, requested_count, current_manpower, current_workload,
     expected_workload, justification, unit_cost, priority, sort_order)
  select v_id, e.val ->> 'position_title', (e.val ->> 'requested_count')::int,
         (e.val ->> 'current_manpower')::int, e.val ->> 'current_workload',
         e.val ->> 'expected_workload', e.val ->> 'justification',
         coalesce((e.val ->> 'unit_cost')::numeric, 0),
         coalesce(e.val ->> 'priority', 'Important'), e.ord
  from jsonb_array_elements(p_positions) with ordinality as e(val, ord);

  insert into public.plan_items
    (plan_id, category, item, details, quantity, unit_cost, priority, justification, sort_order)
  select v_id, e.val ->> 'category', e.val ->> 'item', coalesce(e.val ->> 'details', ''),
         (e.val ->> 'quantity')::int, coalesce((e.val ->> 'unit_cost')::numeric, 0),
         coalesce(e.val ->> 'priority', 'Important'), coalesce(e.val ->> 'justification', ''), e.ord
  from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) with ordinality as e(val, ord);

  return v_id;
end $$;

-- Copies a plan as new drafts, one for each year from p_from to p_to. Years in which the unit
-- already has a plan (other than a rejected one) are left alone. Returns the years created.
create function public.copy_plan(p_plan_id uuid, p_from int, p_to int) returns int[]
language plpgsql security invoker set search_path = ''
as $$
declare
  v_plan public.plans;
  v_id uuid;
  v_done int[] := '{}';
begin
  select * into v_plan from public.plans where id = p_plan_id;
  if not found then
    raise exception 'Plan not found';
  end if;
  if not (select private.can_plan_for(v_plan.department_id)) then
    raise exception 'You can only plan for your own department';
  end if;
  if p_from < 2027 or p_to > 2066 or p_from > p_to then
    raise exception 'Choose a year between 2027 and 2066';
  end if;

  for y in p_from .. p_to loop
    continue when exists (
      select 1 from public.plans p
      where p.department_id = v_plan.department_id and p.plan_year = y and p.status <> 'rejected');
    insert into public.plans (department_id, title, plan_year, summary)
    values (v_plan.department_id,
            replace(v_plan.title, v_plan.plan_year::text, y::text), y, v_plan.summary)
    returning id into v_id;
    insert into public.plan_positions
      (plan_id, position_title, requested_count, current_manpower, current_workload,
       expected_workload, justification, unit_cost, priority, sort_order)
    select v_id, position_title, requested_count, current_manpower, current_workload,
           expected_workload, justification, unit_cost, priority, sort_order
    from public.plan_positions where plan_id = p_plan_id;
    insert into public.plan_items
      (plan_id, category, item, details, quantity, unit_cost, priority, justification, sort_order)
    select v_id, category, item, details, quantity, unit_cost, priority, justification, sort_order
    from public.plan_items where plan_id = p_plan_id;
    v_done := v_done || y;
  end loop;
  return v_done;
end $$;

-- As in 0005, except that a plan with only other resources can be submitted too.
create or replace function public.submit_plan(p_plan_id uuid, p_level public.user_role, p_email text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_plan public.plans;
  v_email text := lower(trim(coalesce(p_email, '')));
begin
  select * into v_plan from public.plans where id = p_plan_id for update;
  if not found or v_plan.created_by <> (select auth.uid()) then
    raise exception 'Plan not found';
  end if;
  if v_plan.status not in ('draft', 'returned') then
    raise exception 'This plan has already been submitted';
  end if;
  if not exists (select 1 from public.plan_positions where plan_id = p_plan_id)
     and not exists (select 1 from public.plan_items where plan_id = p_plan_id) then
    raise exception 'Add at least one position or resource before submitting';
  end if;
  if p_level is null or p_level not in ('hod', 'dean', 'vice_chancellor', 'chancellor') then
    raise exception 'Choose Head of Department, Dean, Vice Chancellor or Chancellor as the next level';
  end if;
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Enter a valid email address for the approver';
  end if;
  if v_email = (select private.my_email()) then
    raise exception 'You cannot send the plan to yourself';
  end if;

  update public.plans
  set status = private.level_status(p_level), approver_email = v_email, submitted_at = now()
  where id = p_plan_id;
  insert into public.plan_approvals (plan_id, stage, action, actor_id, sent_to_level, sent_to_email)
  values (p_plan_id, v_plan.status, 'submitted', (select auth.uid()), p_level, v_email);
end $$;

revoke execute on function public.save_plan(uuid, text, int, text, jsonb, jsonb, uuid) from public, anon;
revoke execute on function public.copy_plan(uuid, int, int) from public, anon;
grant execute on function public.save_plan(uuid, text, int, text, jsonb, jsonb, uuid) to authenticated;
grant execute on function public.copy_plan(uuid, int, int) to authenticated;

-- 5. Departments from the resource planning page -------------------------------------
insert into public.departments (org, name)
select 'AKH', unnest(array[
  'Anaesthesia', 'Biomedical Engineering', 'Cardiology', 'Dental', 'Dermatology',
  'Emergency Medicine', 'ENT', 'Facilities & Maintenance', 'Finance', 'General Surgery',
  'Housekeeping', 'Human Resources', 'Infection Control', 'Information Technology',
  'Intensive Care Unit (ICU)', 'Internal Medicine', 'Laboratory', 'Medical Records', 'Nursing',
  'Obstetrics & Gynaecology', 'Operating Theatres', 'Ophthalmology', 'Orthopaedics',
  'Paediatrics', 'Patient Affairs', 'Pharmacy', 'Physiotherapy & Rehabilitation',
  'Procurement & Supply Chain', 'Psychiatry', 'Quality & Patient Safety', 'Radiology', 'Security'])
on conflict do nothing;

insert into public.departments (org, name)
select 'AKUHS', unnest(array['College of Medicine', 'College of Dentistry', 'College of Nursing',
  'College of Health Sciences'])
on conflict do nothing;

insert into public.departments (org, parent_id, name)
select 'AKUHS', d.id, s.name
from (values
  ('College of Medicine', 'Biomedical Sciences Department'),
  ('College of Medicine', 'Clinical Department'),
  ('College of Medicine', 'Medical Education Department'),
  ('College of Medicine', 'Community Medicine Department'),
  ('College of Dentistry', 'Basic Medical and Dental Sciences'),
  ('College of Dentistry', 'Preventive Dental Sciences'),
  ('College of Dentistry', 'Restorative Dental Sciences'),
  ('College of Dentistry', 'Diagnostic and Surgical Dental Sciences'),
  ('College of Nursing', 'Department of Nursing'),
  ('College of Health Sciences', 'Physiotherapy'),
  ('College of Health Sciences', 'Audiology and Speech Pathology')
) as s(college, name)
join public.departments d on d.org = 'AKUHS' and d.parent_id is null and d.name = s.college
on conflict do nothing;

notify pgrst, 'reload schema';
