-- Routed approvals: each sender picks the next level and names the approver by email.

alter table public.plans add column approver_email text;
alter table public.plan_approvals
  add column sent_to_level public.user_role,
  add column sent_to_email text;

-- Plans submitted under the old fixed chain have no named approver: back to draft.
update public.plans set status = 'draft', submitted_at = null
where status in ('pending_dean', 'pending_vc', 'pending_chancellor', 'pending_hr')
  and approver_email is null;

create function private.my_email() returns text
language sql stable security definer set search_path = ''
as $$ select lower(email) from auth.users where id = (select auth.uid()) $$;

create function private.has_acted(p_plan uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.plan_approvals
                     where plan_id = p_plan and actor_id = (select auth.uid())) $$;

create function private.level_rank(p_level public.user_role) returns int
language sql immutable set search_path = ''
as $$ select case p_level when 'dean' then 1 when 'vice_chancellor' then 2
                          when 'chancellor' then 3 when 'hr' then 4 end $$;

create function private.level_status(p_level public.user_role) returns public.plan_status
language sql immutable set search_path = ''
as $$ select case p_level
  when 'dean' then 'pending_dean'::public.plan_status
  when 'vice_chancellor' then 'pending_vc'::public.plan_status
  when 'chancellor' then 'pending_chancellor'::public.plan_status
  when 'hr' then 'pending_hr'::public.plan_status end $$;

revoke execute on all functions in schema private from public;
grant execute on function private.my_role(), private.my_department(), private.my_email(),
  private.has_acted(uuid) to authenticated;

drop policy plans_read on public.plans;
create policy plans_read on public.plans for select to authenticated using (
  created_by = (select auth.uid())
  or ((select private.my_role()) = 'hod' and department_id = (select private.my_department()))
  or ((select private.my_role()) in ('hr', 'admin') and status <> 'draft')
  or approver_email = (select private.my_email())
  or private.has_acted(id)
);

drop function public.submit_plan(uuid);
drop function public.review_plan(uuid, public.approval_action, text);

-- Head of Department sends the plan to a Dean, Vice Chancellor or Chancellor by email.
create function public.submit_plan(p_plan_id uuid, p_level public.user_role, p_email text)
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
  if p_level is null or p_level not in ('dean', 'vice_chancellor', 'chancellor') then
    raise exception 'Choose Dean, Vice Chancellor or Chancellor as the next level';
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
create function public.review_plan(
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

  v_level := case v_plan.status
    when 'pending_dean' then 'dean' when 'pending_vc' then 'vice_chancellor'
    when 'pending_chancellor' then 'chancellor' when 'pending_hr' then 'hr' end;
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

revoke execute on function public.submit_plan(uuid, public.user_role, text) from public, anon;
revoke execute on function public.review_plan(uuid, public.approval_action, text, public.user_role, text) from public, anon;
grant execute on function public.submit_plan(uuid, public.user_role, text) to authenticated;
grant execute on function public.review_plan(uuid, public.approval_action, text, public.user_role, text) to authenticated;
