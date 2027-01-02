-- Different people, not visits: someone who comes back on three days is one visitor over the week.
-- Also where visitors come from and which pages they open.

/** One line per device, site and day, kept 90 days. `visitor` is a random number, tied to nobody. */
create table public.site_visitors (
  app text not null check (app in ('driver', 'pro')),
  day date not null,
  visitor uuid not null,
  -- How the device arrived that day: google, facebook, direct…
  source text not null check (source ~ '^[a-z]{1,20}$'),
  primary key (app, day, visitor)
);
create index site_visitors_day_idx on public.site_visitors (day);

/** Pages opened, as daily totals: never who opened them. Kept 90 days. */
create table public.site_pages (
  app text not null check (app in ('driver', 'pro')),
  day date not null,
  page text not null check (page ~ '^[a-zA-Z]{1,20}$'),
  views integer not null default 0,
  primary key (app, day, page)
);
create index site_pages_day_idx on public.site_pages (day);

alter table public.site_visitors enable row level security;
alter table public.site_pages enable row level security;
revoke all on public.site_visitors, public.site_pages from public, anon, authenticated;

drop function public.record_view(text, boolean);

/**
 * Called by the website's own server (/api/v1/visit), which leaves robots out. Without a visitor
 * (a browser that keeps nothing), only the page is counted. site_traffic keeps the daily totals for good.
 */
create function public.record_view(p_app text, p_visitor uuid, p_source text, p_page text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Africa/Douala')::date;
  v_new boolean := false;
begin
  if p_visitor is not null then
    insert into public.site_visitors (app, day, visitor, source) values (p_app, v_today, p_visitor, p_source) on conflict do nothing;
    v_new := found;
  end if;
  insert into public.site_traffic as s (app, day, visits, views) values (p_app, v_today, v_new::integer, 1)
  on conflict (app, day) do update set visits = s.visits + excluded.visits, views = s.views + 1;
  insert into public.site_pages as s (app, day, page, views) values (p_app, v_today, p_page, 1)
  on conflict (app, day, page) do update set views = s.views + 1;
  if v_new then
    delete from public.site_visitors where day < v_today - 90;
    delete from public.site_pages where day < v_today - 90;
  end if;
end;
$$;

revoke execute on function public.record_view(text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.record_view(text, uuid, text, text) to service_role;

/** Different visitors and pages opened on each site, sources and pages over 30 days. */
create function public.admin_traffic()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with clock as (
    select (now() at time zone 'Africa/Douala')::date as today
  ),
  sites as (
    select g.app,
           (select jsonb_build_object(
              'today', count(distinct visitor) filter (where day = today),
              'last7d', count(distinct visitor) filter (where day > today - 7),
              'last30d', count(distinct visitor))
              from public.site_visitors v where v.app = g.app and v.day > today - 30) as visitors,
           (select jsonb_build_object(
              'today', coalesce(sum(views) filter (where day = today), 0),
              'last7d', coalesce(sum(views) filter (where day > today - 7), 0),
              'last30d', coalesce(sum(views), 0))
              from public.site_traffic s where s.app = g.app and s.day > today - 30) as views
      from clock, (values ('driver'), ('pro')) as g (app)
  )
  select jsonb_build_object(
    'traffic', (select jsonb_object_agg(app, jsonb_build_object('visitors', visitors, 'views', views)) from sites),
    'sources', (
      select coalesce(jsonb_agg(jsonb_build_object('source', source, 'visitors', n) order by n desc, source), '[]'::jsonb)
        from (select source, count(distinct visitor) as n from clock, public.site_visitors where day > today - 30 group by source) x
    ),
    'pages', (
      select coalesce(jsonb_agg(jsonb_build_object('app', app, 'page', page, 'views', n) order by n desc, app, page), '[]'::jsonb)
        from (select app, page, sum(views) as n from clock, public.site_pages where day > today - 30 group by app, page order by n desc limit 8) x
    )
  );
$$;
revoke execute on function public.admin_traffic() from public, anon, authenticated;

create or replace function public.admin_metrics()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  -- admin_metrics_all() refuses anyone outside the team. admin_traffic() replaces the older traffic figures.
  select (case when public.is_team_admin() then m else m || '{"revenue": null}'::jsonb end)
         || jsonb_build_object('people', public.admin_people() || public.admin_traffic())
    from public.admin_metrics_all() as m;
$$;
