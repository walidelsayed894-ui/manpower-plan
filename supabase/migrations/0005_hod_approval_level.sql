-- Levels in ascending order: Head of Department, Dean, Vice Chancellor, Chancellor, HR.
create or replace function private.level_rank(p_level public.user_role) returns int
language sql immutable set search_path = ''
as $$ select case p_level when 'hod' then 1 when 'dean' then 2 when 'vice_chancellor' then 3
                          when 'chancellor' then 4 when 'hr' then 5 end $$;

create or replace function private.level_status(p_level public.user_role) returns public.plan_status
language sql immutable set search_path = ''
as $$ select case p_level
  when 'hod' then 'pending_hod'::public.plan_status
  when 'dean' then 'pending_dean'::public.plan_status
  when 'vice_chancellor' then 'pending_vc'::public.plan_status
  when 'chancellor' then 'pending_chancellor'::public.plan_status
  when 'hr' then 'pending_hr'::public.plan_status end $$;

create or replace function private.status_level(p_status public.plan_status) returns public.user_role
language sql immutable set search_path = ''
as $$ select case p_status
  when 'pending_hod' then 'hod'::public.user_role
  when 'pending_dean' then 'dean'::public.user_role
  when 'pending_vc' then 'vice_chancellor'::public.user_role
  when 'pending_chancellor' then 'chancellor'::public.user_role
  when 'pending_hr' then 'hr'::public.user_role end $$;

revoke execute on all functions in schema private from public;
grant execute on function private.my_role(), private.my_department(), private.my_email(),
  private.has_acted(uuid) to authenticated;

-- submit_plan and review_plan are redefined from 0003 with two changes:
--   submit_plan accepts 'hod' as a first level;
--   review_plan derives the current level with private.status_level().

-- Head of Department sends the plan to a Dean, Vice Chancellor or Chancellor by email.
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
  if not exists (select 1 from public.plan_positions where plan_id = p_plan_id) then
    raise exception 'Add at least one position before submitting';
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

-- The named approver approves (forwarding to a higher level, or finishing at HR),
-- returns the plan for revision, or rejects it.
create or replace function public.review_plan(
  p_plan_id uuid, p_action public.approval_action, p_comment text,
  p_next_level public.user_role default null, p_next_email text default null
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_plan public.plans;
  v_me text := (select private.my_email());
  v_level public.user_role;
  v_email text := lower(trim(coalesce(p_next_email, '')));
  v_comment text := nullif(trim(coalesce(p_comment, '')), '');
  v_creator_email text;
begin
  if p_action not in ('approved', 'rejected', 'returned') then
    raise exception 'Invalid action';
  end if;

  select * into v_plan from public.plans where id = p_plan_id for update;
  if not found then
    raise exception 'Plan not found';
  end if;

  v_level := private.status_level(v_plan.status);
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
    update public.plans
    set status = case p_action when 'rejected' then 'rejected'::public.plan_status
                               else 'returned'::public.plan_status end,
        approver_email = null
    where id = p_plan_id;
    insert into public.plan_approvals (plan_id, stage, action, comment, actor_id)
    values (p_plan_id, v_plan.status, p_action, v_comment, (select auth.uid()));
    return;
  end if;

  if v_level = 'hr' then
    update public.plans set status = 'approved', approver_email = null where id = p_plan_id;
    insert into public.plan_approvals (plan_id, stage, action, comment, actor_id)
    values (p_plan_id, v_plan.status, 'approved', v_comment, (select auth.uid()));
    return;
  end if;

  if p_next_level is null or private.level_rank(p_next_level) is null
     or private.level_rank(p_next_level) <= private.level_rank(v_level) then
    raise exception 'Choose a higher level to forward the plan to';
  end if;
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Enter a valid email address for the next approver';
  end if;
  select lower(email) into v_creator_email from auth.users where id = v_plan.created_by;
  if v_email = v_me or v_email = v_creator_email then
    raise exception 'The next approver cannot be you or the person who prepared the plan';
  end if;

  update public.plans
  set status = private.level_status(p_next_level), approver_email = v_email
  where id = p_plan_id;
  insert into public.plan_approvals
    (plan_id, stage, action, comment, actor_id, sent_to_level, sent_to_email)
  values (p_plan_id, v_plan.status, 'approved', v_comment, (select auth.uid()), p_next_level, v_email);
end $$;

