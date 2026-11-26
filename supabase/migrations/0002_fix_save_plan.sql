-- WITH ORDINALITY cannot be combined with a column definition list; read the JSON elements directly.
create or replace function public.save_plan(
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
  select v_id, e.val ->> 'position_title', (e.val ->> 'requested_count')::int,
         (e.val ->> 'current_manpower')::int, e.val ->> 'current_workload',
         e.val ->> 'expected_workload', e.val ->> 'justification', e.ord
  from jsonb_array_elements(p_positions) with ordinality as e(val, ord);

  return v_id;
end $$;
