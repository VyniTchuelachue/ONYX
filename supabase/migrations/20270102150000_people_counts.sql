-- Who signs up, who comes back and who installs, for the team's dashboard.
--
-- Every account starts as a driver and becomes a technician once its business listing exists
-- (register_technician), so the role alone does not say who came for ONYX Pro. `signup_app`
-- remembers which of the two apps the account was first opened on.

alter table public.profiles
  add column signup_app text check (signup_app in ('driver', 'pro'));

-- Accounts from before: technicians, and people who had chosen to sign up as one.
update public.profiles p
   set signup_app = case
     when p.role = 'technician' or u.raw_user_meta_data ->> 'intent' = 'technician' then 'pro'
     else 'driver'
   end
  from auth.users u
 where u.id = p.id;

/** One line per person, app and day (Douala time): enough to count people, nothing about what they did. */
create table public.app_visits (
  user_id uuid not null references auth.users (id) on delete cascade,
  app text not null check (app in ('driver', 'pro')),
  day date not null,
  primary key (user_id, app, day)
);
create index app_visits_day_idx on public.app_visits (day);

/** Phones and computers with the app on their home screen. `device` is a random number, tied to nobody. */
create table public.app_installs (
  device uuid not null,
  app text not null check (app in ('driver', 'pro')),
  installed_at timestamptz not null default now(),
  primary key (device, app)
);
create index app_installs_installed_at_idx on public.app_installs (installed_at);

-- Only the functions below touch these tables.
alter table public.app_visits enable row level security;
alter table public.app_installs enable row level security;
revoke all on public.app_visits, public.app_installs from public, anon, authenticated;

create function public.record_visit(p_app text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Africa/Douala')::date;
begin
  if v_uid is null then
    raise exception 'ONYX:unauthenticated';
  end if;
  if p_app is null or p_app not in ('driver', 'pro') then
    raise exception 'ONYX:validation';
  end if;
  update public.profiles set signup_app = p_app where id = v_uid and signup_app is null;
  insert into public.app_visits (user_id, app, day) values (v_uid, p_app, v_today) on conflict do nothing;
  -- Kept 90 days, as the privacy policy says.
  delete from public.app_visits where user_id = v_uid and day < v_today - 90;
end;
$$;

/** Open to visitors: people install the app before they have an account. */
create function public.record_install(p_device uuid, p_app text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_device is null or p_app is null or p_app not in ('driver', 'pro') then
    raise exception 'ONYX:validation';
  end if;
  -- Anyone can call this: past a pace no real launch reaches, further calls count for nothing.
  if (select count(*) from public.app_installs where installed_at > now() - interval '1 hour') >= 300 then
    return;
  end if;
  insert into public.app_installs (device, app) values (p_device, p_app) on conflict do nothing;
end;
$$;

/** The team itself is left out, and so are sign-ups whose address was never confirmed. */
create function public.admin_people()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with clock as (
    select (now() at time zone 'Africa/Douala')::date as today
  ),
  people as (
    select p.id, p.role, p.created_at,
           p.role = 'technician' or p.signup_app is not distinct from 'pro' as pro
      from public.profiles p
      join auth.users u on u.id = p.id
     where p.role <> 'admin' and u.email_confirmed_at is not null
  ),
  visits as (
    select v.user_id, v.day from public.app_visits v join people on people.id = v.user_id
  )
  select jsonb_build_object(
    'customers', (
      select jsonb_build_object(
        'total', count(*),
        'last30d', count(*) filter (where created_at >= now() - interval '30 days')
      ) from people where not pro
    ),
    'technicians', (
      select jsonb_build_object(
        'total', count(*),
        'last30d', count(*) filter (where created_at >= now() - interval '30 days'),
        'unfinished', count(*) filter (where role <> 'technician')
      ) from people where pro
    ),
    'active', (
      select jsonb_build_object(
        'today', count(distinct user_id) filter (where day = today),
        'last7d', count(distinct user_id) filter (where day > today - 7),
        'last30d', count(distinct user_id) filter (where day > today - 30)
      ) from clock left join visits on true
    ),
    'installs', (
      select jsonb_build_object(
        'driver', count(*) filter (where app = 'driver'),
        'pro', count(*) filter (where app = 'pro'),
        'last30d', count(*) filter (where installed_at >= now() - interval '30 days')
      ) from public.app_installs
    ),
    'daily', (
      select jsonb_agg(
        jsonb_build_object(
          'date', to_char(d, 'YYYY-MM-DD'),
          'customers', (select count(*) from people where not pro and (created_at at time zone 'Africa/Douala')::date = d::date),
          'technicians', (select count(*) from people where pro and (created_at at time zone 'Africa/Douala')::date = d::date)
        ) order by d
      )
      from clock, generate_series((today - 13)::timestamp, today::timestamp, interval '1 day') as d
    )
  );
$$;

create or replace function public.admin_metrics()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  -- admin_metrics_all() refuses anyone outside the team.
  select (case when public.is_team_admin() then m else m || '{"revenue": null}'::jsonb end)
         || jsonb_build_object('people', public.admin_people())
    from public.admin_metrics_all() as m;
$$;

revoke execute on function public.record_visit(text), public.record_install(uuid, text), public.admin_people() from public, anon, authenticated;
grant execute on function public.record_visit(text) to authenticated;
grant execute on function public.record_install(uuid, text) to anon, authenticated;
