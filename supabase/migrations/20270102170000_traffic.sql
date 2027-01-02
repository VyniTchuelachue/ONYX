-- Website traffic for the team's dashboard, and sign-ins split between customers and technicians.

/** Two numbers per site and per day. No visitor, address or page is recorded. */
create table public.site_traffic (
  app text not null check (app in ('driver', 'pro')),
  day date not null,
  -- A device counts one visit per site and per day, however many pages it opens.
  visits integer not null default 0,
  views integer not null default 0,
  primary key (app, day)
);
alter table public.site_traffic enable row level security;
revoke all on public.site_traffic from public, anon, authenticated;

/** Called by the website's own server (/api/v1/visit), which leaves robots out. */
create function public.record_view(p_app text, p_first boolean)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.site_traffic as s (app, day, visits, views)
  values (p_app, (now() at time zone 'Africa/Douala')::date, case when p_first then 1 else 0 end, 1)
  on conflict (app, day) do update set visits = s.visits + excluded.visits, views = s.views + 1;
$$;

/** The team itself is left out, and so are sign-ups whose address was never confirmed. */
create or replace function public.admin_people()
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
    select p.id, p.role, p.full_name, p.created_at,
           (p.created_at at time zone 'Africa/Douala')::date as day,
           p.role = 'technician' or p.signup_app is not distinct from 'pro' as pro
      from public.profiles p
      join auth.users u on u.id = p.id
     where p.role <> 'admin' and u.email_confirmed_at is not null
  ),
  visits as (
    select v.user_id, v.day, people.pro from public.app_visits v join people on people.id = v.user_id
  ),
  groups as (
    select g.pro,
           count(people.id) as total,
           count(people.id) filter (where day = today) as today,
           count(people.id) filter (where day > today - 7) as last7d,
           count(people.id) filter (where day > today - 30) as last30d,
           count(people.id) filter (where role <> 'technician') as unfinished
      from clock, (values (false), (true)) as g (pro)
      left join people on people.pro = g.pro
     group by g.pro
  ),
  active as (
    select g.pro,
           count(distinct user_id) filter (where day = today) as today,
           count(distinct user_id) filter (where day > today - 7) as last7d,
           count(distinct user_id) filter (where day > today - 30) as last30d
      from clock, (values (false), (true)) as g (pro)
      left join visits on visits.pro = g.pro
     group by g.pro
  ),
  sites as (
    select g.app,
           coalesce(sum(visits) filter (where day = today), 0) as visits_today,
           coalesce(sum(visits) filter (where day > today - 7), 0) as visits_7d,
           coalesce(sum(visits) filter (where day > today - 30), 0) as visits_30d,
           coalesce(sum(views) filter (where day = today), 0) as views_today,
           coalesce(sum(views) filter (where day > today - 7), 0) as views_7d,
           coalesce(sum(views) filter (where day > today - 30), 0) as views_30d
      from clock, (values ('driver'), ('pro')) as g (app)
      left join public.site_traffic s on s.app = g.app
     group by g.app
  )
  select jsonb_build_object(
    'customers', (
      select jsonb_build_object('total', g.total, 'today', g.today, 'last7d', g.last7d, 'last30d', g.last30d,
        'active', jsonb_build_object('today', a.today, 'last7d', a.last7d, 'last30d', a.last30d))
        from groups g join active a using (pro) where not pro
    ),
    'technicians', (
      select jsonb_build_object('total', g.total, 'today', g.today, 'last7d', g.last7d, 'last30d', g.last30d, 'unfinished', g.unfinished,
        'active', jsonb_build_object('today', a.today, 'last7d', a.last7d, 'last30d', a.last30d))
        from groups g join active a using (pro) where pro
    ),
    -- Both groups together. Nobody is in two, so the groups add up.
    'active', (
      select jsonb_build_object('today', sum(today), 'last7d', sum(last7d), 'last30d', sum(last30d)) from active
    ),
    'installs', (
      select jsonb_build_object(
        'driver', count(*) filter (where app = 'driver'),
        'pro', count(*) filter (where app = 'pro'),
        'last30d', count(*) filter (where installed_at >= now() - interval '30 days')
      ) from public.app_installs
    ),
    'traffic', (
      select jsonb_object_agg(app, jsonb_build_object(
        'visits', jsonb_build_object('today', visits_today, 'last7d', visits_7d, 'last30d', visits_30d),
        'views', jsonb_build_object('today', views_today, 'last7d', views_7d, 'last30d', views_30d)
      )) from sites
    ),
    'daily', (
      select jsonb_agg(
        jsonb_build_object(
          'date', to_char(d, 'YYYY-MM-DD'),
          'customers', (select count(*) from people where not pro and day = d::date),
          'technicians', (select count(*) from people where pro and day = d::date),
          'visits', jsonb_build_object(
            'driver', coalesce((select visits from public.site_traffic where app = 'driver' and day = d::date), 0),
            'pro', coalesce((select visits from public.site_traffic where app = 'pro' and day = d::date), 0)
          )
        ) order by d
      )
      from clock, generate_series((today - 13)::timestamp, today::timestamp, interval '1 day') as d
    ),
    'latest', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'name', full_name, 'app', case when pro then 'pro' else 'driver' end,
        'unfinished', pro and role <> 'technician', 'createdAt', created_at
      ) order by created_at desc), '[]'::jsonb)
      from (select * from people order by created_at desc limit 8) l
    )
  );
$$;

revoke execute on function public.record_view(text, boolean) from public, anon, authenticated;
grant execute on function public.record_view(text, boolean) to service_role;
