-- The ONYX team, in three levels:
--   owner    the super administrator: everything, including naming other owners.
--   admin    runs the platform, sees the money, adds admins and managers.
--   manager  an employee: verifies technicians, follows requests and reviews. No money, no team.
-- Nobody can sign up for any of them: a team member gives access to an existing account.
-- The rules mirror canChangeTeam() in packages/core/src/domain/team.ts: change both together.

alter table public.profiles
  add column team_level text,
  add column team_added_by uuid references auth.users (id) on delete set null,
  add column team_added_at timestamptz;

update public.profiles set team_level = 'admin', team_added_at = now() where role = 'admin';

alter table public.profiles add constraint profiles_team_level_check check (
  (role = 'admin') = (team_level is not null)
  and (team_level is null or team_level in ('owner', 'admin', 'manager'))
);

create function public.my_team_level()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select team_level from public.profiles where id = auth.uid() and role = 'admin';
$$;

/** Owners and admins: the levels that see money and manage the team. */
create function public.is_team_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.my_team_level() in ('owner', 'admin'), false);
$$;

-- ── Money: owners and admins only ───────────────────────────────────────────
drop policy "Admins read every payment" on public.payments;
create policy "Owners and admins read every payment" on public.payments
  for select to authenticated
  using ((select public.is_team_admin()));

create or replace function public.admin_settle_commission(p_payment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_team_admin() then
    raise exception 'ONYX:forbidden';
  end if;
  update public.payments
     set commission_settled_at = coalesce(commission_settled_at, now())
   where id = p_payment_id;
  if not found then
    raise exception 'ONYX:not_found';
  end if;
end;
$$;

-- Same figures as before, without the amounts for managers.
alter function public.admin_metrics() rename to admin_metrics_all;
revoke execute on function public.admin_metrics_all() from public, anon, authenticated;

create function public.admin_metrics()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.is_team_admin() then m else m || '{"revenue": null}'::jsonb end
    from public.admin_metrics_all() as m;
$$;

alter function public.admin_technician_performance(uuid) rename to admin_technician_performance_all;
revoke execute on function public.admin_technician_performance_all(uuid) from public, anon, authenticated;

create function public.admin_technician_performance(p_technician_id uuid default null)
returns table (
  technician_id uuid,
  business_name text,
  area text,
  verification_status public.verification_status,
  jobs_completed_30d bigint,
  jobs_cancelled_30d bigint,
  completion_rate numeric,
  avg_response_minutes integer,
  rating_avg numeric,
  rating_count integer,
  revenue_30d bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.technician_id, p.business_name, p.area, p.verification_status, p.jobs_completed_30d, p.jobs_cancelled_30d,
         p.completion_rate, p.avg_response_minutes, p.rating_avg, p.rating_count,
         case when public.is_team_admin() then p.revenue_30d end
    from public.admin_technician_performance_all(p_technician_id) p
   -- Managers get another order: sorting by revenue would tell who earns most.
   order by case when public.is_team_admin() then p.revenue_30d end desc nulls last, p.jobs_completed_30d desc, p.business_name;
$$;

-- ── Managing the team ───────────────────────────────────────────────────────
create function public.team_members()
returns table (user_id uuid, full_name text, email text, level text, added_by text, added_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not public.is_team_admin() then
    raise exception 'ONYX:forbidden';
  end if;
  return query
    select p.id, p.full_name, p.email, p.team_level, a.full_name, p.team_added_at
      from public.profiles p
      left join public.profiles a on a.id = p.team_added_by
     where p.role = 'admin'
     order by array_position(array['owner', 'admin', 'manager'], p.team_level), p.full_name;
end;
$$;

/** May the signed-in person move someone from one level to another? Null means outside the team. */
create function public.require_team_change(p_from text, p_to text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me text := public.my_team_level();
begin
  if v_me is null or v_me = 'manager' then
    raise exception 'ONYX:forbidden';
  end if;
  if v_me = 'admin' and (
    p_from is not distinct from 'owner' or p_to is not distinct from 'owner'
    or (p_from is not distinct from 'admin' and p_to is distinct from 'admin')
  ) then
    raise exception 'ONYX:forbidden';
  end if;
  -- ONYX always keeps an owner. Callers hold the team lock, so two owners can't step down at once.
  if p_from is not distinct from 'owner' and p_to is distinct from 'owner'
     and (select count(*) from public.profiles where team_level = 'owner') = 1 then
    raise exception 'ONYX:limit_reached';
  end if;
end;
$$;

create function public.set_team_level(p_email text, p_level text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target public.profiles;
begin
  if not public.is_team_admin() then
    raise exception 'ONYX:forbidden';
  end if;
  if p_level is null or p_level not in ('owner', 'admin', 'manager') then
    raise exception 'ONYX:validation';
  end if;
  perform pg_advisory_xact_lock(hashtext('onyx_team'));
  -- Only a confirmed address: otherwise anyone could sign up with a colleague's address and wait.
  select p.* into v_target
    from public.profiles p
    join auth.users u on u.id = p.id
   where lower(u.email) = lower(btrim(p_email)) and u.email_confirmed_at is not null
     for update of p;
  if not found then
    raise exception 'ONYX:not_found';
  end if;
  -- A technician must not verify their own listing.
  if exists (select 1 from public.technicians where user_id = v_target.id) then
    raise exception 'ONYX:conflict';
  end if;
  perform public.require_team_change(v_target.team_level, p_level);
  update public.profiles
     set role = 'admin',
         team_level = p_level,
         team_added_by = case when v_target.team_level is null then auth.uid() else team_added_by end,
         team_added_at = case when v_target.team_level is null then now() else team_added_at end
   where id = v_target.id;
end;
$$;

create function public.remove_from_team(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_level text;
begin
  if not public.is_team_admin() then
    raise exception 'ONYX:forbidden';
  end if;
  perform pg_advisory_xact_lock(hashtext('onyx_team'));
  select team_level into v_level from public.profiles where id = p_user_id and role = 'admin' for update;
  if not found then
    raise exception 'ONYX:not_found';
  end if;
  perform public.require_team_change(v_level, null);
  update public.profiles
     set role = 'driver', team_level = null, team_added_by = null, team_added_at = null
   where id = p_user_id;
end;
$$;

/**
 * Names an owner from the Supabase SQL editor, for the very first one or if every owner is lost:
 *   select public.make_owner('you@example.com');
 * No app account may call it, whatever its level.
 */
create function public.make_owner(p_email text)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
begin
  select id into v_id from auth.users where lower(email) = lower(btrim(p_email));
  if not found then
    raise exception 'No ONYX account uses %. Sign up on the site first, then run this again.', p_email;
  end if;
  if exists (select 1 from public.technicians where user_id = v_id) then
    raise exception '% is a technician account. Use another address for the team.', p_email;
  end if;
  update public.profiles
     set role = 'admin', team_level = 'owner', team_added_at = coalesce(team_added_at, now())
   where id = v_id;
  return p_email || ' is now an owner of ONYX.';
end;
$$;

-- A team member can't also open a technician listing (see set_team_level).
create function public.refuse_team_listing()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.user_id is not null and exists (select 1 from public.profiles where id = new.user_id and role = 'admin') then
    raise exception 'ONYX:forbidden';
  end if;
  return new;
end;
$$;

create trigger technicians_refuse_team before insert or update of user_id on public.technicians
  for each row execute function public.refuse_team_listing();

revoke execute on function
  public.my_team_level(), public.is_team_admin(), public.admin_metrics(), public.admin_technician_performance(uuid),
  public.team_members(), public.require_team_change(text, text), public.set_team_level(text, text),
  public.remove_from_team(uuid), public.make_owner(text), public.refuse_team_listing()
from public, anon, authenticated;
grant execute on function
  public.my_team_level(), public.is_team_admin(), public.admin_metrics(), public.admin_technician_performance(uuid),
  public.team_members(), public.set_team_level(text, text), public.remove_from_team(uuid)
to authenticated;
revoke execute on function public.make_owner(text) from service_role;
