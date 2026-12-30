-- The marketplace: job posts with proposals, fixed-price services, and messages.
--
-- Hiring a proposal or ordering a service creates a row in service_requests whose price is
-- already agreed, so tracking, payment and reviews work exactly as for an urgent request.
-- Same principles as before: clients read through row level security, every write goes
-- through a function that checks who is calling.

-- ── tables ───────────────────────────────────────────────────────────────────

create table public.job_posts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 8 and 90),
  description text not null check (char_length(description) between 20 and 1000),
  specialty text not null check (specialty in (
    'mechanic', 'electrical', 'tires', 'towing', 'battery', 'diagnostics', 'ac', 'bodywork'
  )),
  vehicle jsonb not null default '{}'::jsonb check (jsonb_typeof(vehicle) = 'object' and octet_length(vehicle::text) <= 1000),
  budget integer check (budget between 500 and 10000000),
  timing text not null check (timing in ('asap', 'this_week', 'flexible')),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  landmark text not null check (char_length(landmark) between 3 and 200),
  place_label text check (char_length(place_label) <= 120),
  contact_name text not null check (char_length(contact_name) between 2 and 80),
  contact_phone text not null check (contact_phone ~ '^\+[1-9][0-9]{7,14}$'),
  status text not null default 'open' check (status in ('open', 'hired', 'closed')),
  request_id uuid references public.service_requests (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index job_posts_client_idx on public.job_posts (client_id, created_at desc);
create index job_posts_open_idx on public.job_posts (created_at desc) where status = 'open';
create index job_posts_request_idx on public.job_posts (request_id);

create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.job_posts (id) on delete cascade,
  technician_id uuid not null references public.technicians (id) on delete cascade,
  price integer not null check (price between 500 and 10000000),
  start text not null check (start in ('today', 'tomorrow', 'this_week')),
  duration_hours integer not null check (duration_hours between 1 and 720),
  message text not null check (char_length(message) between 20 and 1000),
  status text not null default 'submitted' check (status in ('submitted', 'shortlisted', 'accepted', 'declined', 'withdrawn')),
  created_at timestamptz not null default now(),
  unique (job_id, technician_id)
);
create index proposals_technician_idx on public.proposals (technician_id, created_at desc);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  technician_id uuid not null references public.technicians (id) on delete cascade,
  title text not null check (char_length(title) between 8 and 80),
  description text not null check (char_length(description) between 20 and 1200),
  specialty text not null check (specialty in (
    'mechanic', 'electrical', 'tires', 'towing', 'battery', 'diagnostics', 'ac', 'bodywork'
  )),
  tiers jsonb not null check (jsonb_typeof(tiers) = 'array' and jsonb_array_length(tiers) between 1 and 3 and octet_length(tiers::text) <= 8000),
  active boolean not null default true,
  orders_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index services_technician_idx on public.services (technician_id);
create index services_active_idx on public.services (specialty, orders_count desc) where active;

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references auth.users (id) on delete cascade,
  technician_id uuid not null references public.technicians (id) on delete cascade,
  client_read_at timestamptz not null default now(),
  technician_read_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (client_id, technician_id)
);
create index conversations_technician_idx on public.conversations (technician_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender text not null check (sender in ('client', 'technician')),
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default clock_timestamp()
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);

create trigger job_posts_updated_at before update on public.job_posts
  for each row execute function public.set_updated_at();
create trigger services_updated_at before update on public.services
  for each row execute function public.set_updated_at();

alter table public.service_requests
  add column source text not null default 'sos' check (source in ('sos', 'job', 'service')),
  add column title text check (char_length(title) <= 160),
  add column agreed_price integer check (agreed_price between 500 and 10000000),
  add column job_post_id uuid references public.job_posts (id) on delete set null,
  add column service_id uuid references public.services (id) on delete set null,
  add constraint service_requests_planned_price check (source = 'sos' or agreed_price is not null);
create index service_requests_job_post_idx on public.service_requests (job_post_id);
create index service_requests_service_idx on public.service_requests (service_id);

alter table public.request_events drop constraint request_events_type_check;
alter table public.request_events add constraint request_events_type_check check (type in (
  'created', 'hired', 'accepted', 'declined', 'released', 'en_route', 'arrived', 'diagnosis', 'quote_sent',
  'quote_accepted', 'quote_declined', 'started', 'completed', 'cancelled', 'reviewed'
));

-- ── who reads what ───────────────────────────────────────────────────────────

alter table public.job_posts enable row level security;
alter table public.proposals enable row level security;
alter table public.services enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
revoke all on public.job_posts, public.proposals, public.services, public.conversations, public.messages from anon, authenticated;

grant select on public.job_posts, public.proposals, public.conversations, public.messages to authenticated;
grant select on public.services to anon, authenticated;

-- Professionals read open jobs through technician_jobs(), which leaves out the phone number,
-- the landmark and the exact position.
create policy "Clients read their job posts" on public.job_posts
  for select to authenticated
  using (client_id = (select auth.uid()) or (select public.is_admin()));

create policy "Proposals are read by their author and the client" on public.proposals
  for select to authenticated
  using (
    technician_id = (select public.my_technician_id())
    or exists (select 1 from public.job_posts j where j.id = proposals.job_id)
  );

create policy "Anyone reads services on sale" on public.services
  for select to anon, authenticated
  using (
    active and exists (
      select 1 from public.technicians t where t.id = services.technician_id and t.verification_status = 'verified'
    )
  );

create policy "Technicians read their own services" on public.services
  for select to authenticated
  using (technician_id = (select public.my_technician_id()));

create policy "Participants read their conversations" on public.conversations
  for select to authenticated
  using (client_id = (select auth.uid()) or technician_id = (select public.my_technician_id()));

create policy "Participants read their messages" on public.messages
  for select to authenticated
  using (exists (select 1 from public.conversations c where c.id = messages.conversation_id));

alter publication supabase_realtime add table public.job_posts, public.proposals, public.messages;

-- ── helpers ──────────────────────────────────────────────────────────────────

-- "Arielle Ekambi" → "Arielle E.": what people see before they work together.
create function public.short_name(p_full_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when btrim(coalesce(p_full_name, '')) !~ '\s' then btrim(coalesce(p_full_name, ''))
    else split_part(btrim(p_full_name), ' ', 1) || ' ' || left(regexp_replace(btrim(p_full_name), '^.*\s', ''), 1) || '.'
  end;
$$;

-- Mirrors SPECIALTY_CATEGORY.
create function public.specialty_category(p_specialty text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_specialty
    when 'mechanic' then 'engine'
    when 'electrical' then 'electrical'
    when 'tires' then 'flat_tire'
    when 'battery' then 'battery'
    when 'diagnostics' then 'warning_light'
    else 'other'
  end;
$$;

-- An open job as professionals see it.
create function public.job_listing(p_job public.job_posts)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_job.id,
    'client_name', public.short_name(p_job.contact_name),
    'title', p_job.title,
    'description', p_job.description,
    'specialty', p_job.specialty,
    'vehicle', p_job.vehicle - 'plate',
    'budget', p_job.budget,
    'timing', p_job.timing,
    'place_label', p_job.place_label,
    'status', p_job.status,
    'approx_lat', round(p_job.lat::numeric, 2)::double precision,
    'approx_lng', round(p_job.lng::numeric, 2)::double precision,
    'proposal_count', (select count(*) from public.proposals p where p.job_id = p_job.id and p.status <> 'withdrawn'),
    'created_at', p_job.created_at
  );
$$;

-- ── clients: job posts ───────────────────────────────────────────────────────

create function public.create_job_post(p_data jsonb)
returns public.job_posts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.job_posts;
begin
  if v_uid is null then
    raise exception 'ONYX:unauthenticated';
  end if;
  -- Mirrors MAX_OPEN_JOBS_PER_CLIENT.
  if (select count(*) from public.job_posts where client_id = v_uid and status = 'open') >= 5 then
    raise exception 'ONYX:limit_reached';
  end if;
  insert into public.job_posts (
    client_id, title, description, specialty, vehicle, budget, timing, lat, lng, landmark, place_label, contact_name, contact_phone
  ) values (
    v_uid, btrim(p_data ->> 'title'), btrim(p_data ->> 'description'), p_data ->> 'specialty',
    coalesce(p_data -> 'vehicle', '{}'::jsonb), (p_data ->> 'budget')::integer, p_data ->> 'timing',
    (p_data -> 'location' ->> 'lat')::double precision, (p_data -> 'location' ->> 'lng')::double precision,
    btrim(p_data ->> 'landmark'), nullif(btrim(p_data ->> 'placeLabel'), ''),
    btrim(p_data ->> 'contactName'), p_data ->> 'contactPhone'
  )
  returning * into v_row;
  return v_row;
end;
$$;

create function public.require_my_job(p_job_id uuid)
returns public.job_posts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job public.job_posts;
begin
  if auth.uid() is null then
    raise exception 'ONYX:unauthenticated';
  end if;
  select * into v_job from public.job_posts where id = p_job_id for update;
  if not found then
    raise exception 'ONYX:not_found';
  end if;
  if v_job.client_id <> auth.uid() then
    raise exception 'ONYX:forbidden';
  end if;
  return v_job;
end;
$$;

create function public.close_job_post(p_job_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job public.job_posts := public.require_my_job(p_job_id);
begin
  if v_job.status <> 'open' then
    raise exception 'ONYX:invalid_transition';
  end if;
  update public.job_posts set status = 'closed' where id = p_job_id;
  update public.proposals set status = 'declined' where job_id = p_job_id and status in ('submitted', 'shortlisted');
end;
$$;

-- Shortlist, un-shortlist or decline a proposal.
create function public.review_proposal(p_proposal_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job_id uuid;
begin
  if p_status is null or p_status not in ('submitted', 'shortlisted', 'declined') then
    raise exception 'ONYX:validation';
  end if;
  select job_id into v_job_id from public.proposals where id = p_proposal_id;
  if not found then
    raise exception 'ONYX:not_found';
  end if;
  perform public.require_my_job(v_job_id);
  update public.proposals set status = p_status where id = p_proposal_id and status in ('submitted', 'shortlisted');
  if not found then
    raise exception 'ONYX:invalid_transition';
  end if;
end;
$$;

-- p_price is the price the client saw: if the professional has just changed it, nobody is hired.
create function public.hire_proposal(p_proposal_id uuid, p_price integer)
returns public.service_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job public.job_posts;
  v_proposal public.proposals;
  v_tech public.technicians;
  v_row public.service_requests;
begin
  select * into v_proposal from public.proposals where id = p_proposal_id;
  if not found then
    raise exception 'ONYX:not_found';
  end if;
  -- Locks the job, so two people hired at once is impossible.
  v_job := public.require_my_job(v_proposal.job_id);
  select * into v_proposal from public.proposals where id = p_proposal_id for update;
  if v_job.status <> 'open' or v_proposal.status not in ('submitted', 'shortlisted') or v_proposal.price is distinct from p_price then
    raise exception 'ONYX:conflict';
  end if;
  select * into v_tech from public.technicians where id = v_proposal.technician_id and verification_status = 'verified';
  if not found then
    raise exception 'ONYX:not_found';
  end if;

  for attempt in 1..5 loop
    begin
      insert into public.service_requests (
        code, driver_id, contact_name, contact_phone, technician_id, status, accepted_at, source, title, agreed_price,
        job_post_id, category, description, urgency, vehicle, lat, lng, landmark, place_label
      ) values (
        public.generate_request_code(), v_job.client_id, v_job.contact_name, v_job.contact_phone, v_tech.id, 'accepted', now(),
        'job', v_job.title, v_proposal.price, v_job.id, public.specialty_category(v_job.specialty), v_job.description, 'low',
        v_job.vehicle, v_job.lat, v_job.lng, v_job.landmark, v_job.place_label
      )
      returning * into v_row;
      exit;
    exception when unique_violation then
      if attempt = 5 then
        raise;
      end if;
    end;
  end loop;

  update public.proposals set status = 'accepted' where id = p_proposal_id;
  update public.proposals set status = 'declined' where job_id = v_job.id and id <> p_proposal_id and status in ('submitted', 'shortlisted');
  update public.job_posts set status = 'hired', request_id = v_row.id where id = v_job.id;
  perform public.log_request_event(
    v_row.id, 'hired', 'driver', jsonb_build_object('technicianName', v_tech.business_name, 'amount', v_proposal.price)
  );
  return v_row;
end;
$$;

-- ── professionals: find work ─────────────────────────────────────────────────

-- Open jobs around the signed-in professional, or one of them (also once it is no longer
-- open, if they answered it). Each comes with the distance and their own proposal.
create function public.technician_jobs(p_job_id uuid default null)
returns setof jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select public.job_listing(j)
      || jsonb_build_object(
           'distance_km', round(public.distance_km(t.lat, t.lng, j.lat, j.lng)::numeric, 1),
           'my_proposal', to_jsonb(p)
         )
    from public.technicians t
    join public.job_posts j on j.client_id is distinct from t.user_id
    left join public.proposals p on p.job_id = j.id and p.technician_id = t.id and p.status <> 'withdrawn'
   where t.user_id = auth.uid()
     and t.verification_status = 'verified'
     and case
           when p_job_id is null then j.status = 'open'
             and public.distance_km(t.lat, t.lng, j.lat, j.lng) <= greatest(40, t.service_radius_km)
           else j.id = p_job_id and (j.status = 'open' or p.id is not null)
         end
   order by (j.specialty = any (t.specialties)) desc, j.created_at desc
   limit 100;
$$;

create function public.my_proposals()
returns setof jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select to_jsonb(p) || jsonb_build_object('job', public.job_listing(j))
    from public.proposals p
    join public.job_posts j on j.id = p.job_id
   where p.technician_id = public.my_technician_id()
   order by p.created_at desc
   limit 100;
$$;

create function public.submit_proposal(p_job_id uuid, p_price integer, p_start text, p_duration_hours integer, p_message text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tech public.technicians := public.require_my_technician(true);
  v_job public.job_posts;
begin
  select * into v_job from public.job_posts where id = p_job_id for share;
  if not found then
    raise exception 'ONYX:not_found';
  end if;
  if v_job.client_id = auth.uid() then
    raise exception 'ONYX:forbidden';
  end if;
  if v_job.status <> 'open' then
    raise exception 'ONYX:conflict';
  end if;
  insert into public.proposals as p (job_id, technician_id, price, start, duration_hours, message)
  values (p_job_id, v_tech.id, p_price, p_start, p_duration_hours, btrim(p_message))
  on conflict (job_id, technician_id) do update
     set price = excluded.price, start = excluded.start, duration_hours = excluded.duration_hours,
         message = excluded.message,
         status = case when p.status = 'withdrawn' then 'submitted' else p.status end,
         created_at = case when p.status = 'withdrawn' then now() else p.created_at end
   where p.status in ('withdrawn', 'submitted', 'shortlisted');
  if not found then
    raise exception 'ONYX:conflict';
  end if;
end;
$$;

create function public.withdraw_proposal(p_proposal_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tech public.technicians := public.require_my_technician(false);
  v_proposal public.proposals;
begin
  select * into v_proposal from public.proposals where id = p_proposal_id for update;
  if not found then
    raise exception 'ONYX:not_found';
  end if;
  if v_proposal.technician_id <> v_tech.id then
    raise exception 'ONYX:forbidden';
  end if;
  if v_proposal.status not in ('submitted', 'shortlisted') then
    raise exception 'ONYX:invalid_transition';
  end if;
  update public.proposals set status = 'withdrawn' where id = p_proposal_id;
end;
$$;

-- ── services ─────────────────────────────────────────────────────────────────

-- One to three packages with distinct ids, a price in range and at least one included item.
create function public.valid_service_tiers(p_tiers jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(p_tiers) = 'array'
     and jsonb_array_length(p_tiers) between 1 and 3
     and (select count(distinct t ->> 'id') from jsonb_array_elements(p_tiers) t) = jsonb_array_length(p_tiers)
     and not exists (
       select 1 from jsonb_array_elements(p_tiers) t
        where coalesce(
          t ->> 'id' in ('basic', 'standard', 'premium')
          and char_length(t ->> 'title') between 3 and 60
          and jsonb_typeof(t -> 'price') = 'number' and (t ->> 'price')::numeric between 500 and 10000000
          and (t ->> 'price')::numeric % 1 = 0
          and jsonb_typeof(t -> 'durationHours') = 'number' and (t ->> 'durationHours')::numeric between 1 and 720
          and jsonb_typeof(t -> 'includes') = 'array' and jsonb_array_length(t -> 'includes') between 1 and 6
          and not jsonb_path_exists(t -> 'includes', '$[*] ? (@.type() != "string")'),
          false
        ) is not true
     );
$$;

create function public.save_service(p_data jsonb, p_service_id uuid default null)
returns public.services
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tech public.technicians := public.require_my_technician(true);
  v_row public.services;
begin
  if not coalesce(public.valid_service_tiers(p_data -> 'tiers'), false) then
    raise exception 'ONYX:validation';
  end if;
  if p_service_id is null then
    -- Mirrors MAX_SERVICES_PER_TECHNICIAN.
    if (select count(*) from public.services where technician_id = v_tech.id) >= 8 then
      raise exception 'ONYX:limit_reached';
    end if;
    insert into public.services (technician_id, title, description, specialty, tiers)
    values (v_tech.id, btrim(p_data ->> 'title'), btrim(p_data ->> 'description'), p_data ->> 'specialty', p_data -> 'tiers')
    returning * into v_row;
    return v_row;
  end if;

  select * into v_row from public.services where id = p_service_id for update;
  if not found then
    raise exception 'ONYX:not_found';
  end if;
  if v_row.technician_id <> v_tech.id then
    raise exception 'ONYX:forbidden';
  end if;
  update public.services
     set title = btrim(p_data ->> 'title'), description = btrim(p_data ->> 'description'),
         specialty = p_data ->> 'specialty', tiers = p_data -> 'tiers'
   where id = p_service_id
  returning * into v_row;
  return v_row;
end;
$$;

create function public.set_service_active(p_service_id uuid, p_active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tech public.technicians := public.require_my_technician(false);
begin
  update public.services set active = coalesce(p_active, false) where id = p_service_id and technician_id = v_tech.id;
  if not found then
    raise exception 'ONYX:not_found';
  end if;
end;
$$;

-- Orders wait for the professional's answer, like a request sent to one technician.
create function public.order_service(p_service_id uuid, p_tier text, p_data jsonb)
returns public.service_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_service public.services;
  v_tech public.technicians;
  v_tier jsonb;
  v_row public.service_requests;
begin
  if v_uid is null then
    raise exception 'ONYX:unauthenticated';
  end if;
  select * into v_service from public.services where id = p_service_id and active;
  if not found then
    raise exception 'ONYX:not_found';
  end if;
  select * into v_tech from public.technicians where id = v_service.technician_id and verification_status = 'verified';
  if not found then
    raise exception 'ONYX:not_found';
  end if;
  if v_tech.user_id = v_uid then
    raise exception 'ONYX:forbidden';
  end if;
  select t into v_tier from jsonb_array_elements(v_service.tiers) t where t ->> 'id' = p_tier;
  if v_tier is null then
    raise exception 'ONYX:not_found';
  end if;
  if (select count(*) from public.service_requests where driver_id = v_uid and source = 'service' and status = 'pending') >= 5 then
    raise exception 'ONYX:limit_reached';
  end if;
  if octet_length(coalesce(p_data -> 'vehicle', '{}'::jsonb)::text) > 1000 then
    raise exception 'ONYX:validation';
  end if;

  for attempt in 1..5 loop
    begin
      insert into public.service_requests (
        code, driver_id, contact_name, contact_phone, requested_technician_id, source, title, agreed_price, service_id,
        category, description, urgency, vehicle, lat, lng, landmark, place_label
      ) values (
        public.generate_request_code(), v_uid, btrim(p_data ->> 'contactName'), p_data ->> 'contactPhone', v_tech.id, 'service',
        left(v_service.title || ' (' || (v_tier ->> 'title') || ')', 160), (v_tier ->> 'price')::integer, v_service.id,
        public.specialty_category(v_service.specialty), left(coalesce(btrim(p_data ->> 'note'), ''), 500), 'low',
        coalesce(p_data -> 'vehicle', '{}'::jsonb),
        (p_data -> 'location' ->> 'lat')::double precision, (p_data -> 'location' ->> 'lng')::double precision,
        btrim(p_data ->> 'landmark'), nullif(btrim(p_data ->> 'placeLabel'), '')
      )
      returning * into v_row;
      exit;
    exception when unique_violation then
      if attempt = 5 then
        raise;
      end if;
    end;
  end loop;
  perform public.log_request_event(v_row.id, 'created', 'driver');
  return v_row;
end;
$$;

create function public.count_service_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.services set orders_count = orders_count + 1 where id = new.service_id;
  return null;
end;
$$;
create trigger service_requests_count_order
  after update of status on public.service_requests
  for each row when (new.status = 'completed' and old.status <> 'completed' and new.service_id is not null)
  execute function public.count_service_order();

-- ── messages ─────────────────────────────────────────────────────────────────

-- A client can write to any verified professional. A professional can only write to the
-- client of a job they answered, or of a request they are working on.
create function public.open_conversation(p_technician_id uuid default null, p_job_id uuid default null, p_request_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tech public.technicians;
  v_client uuid;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'ONYX:unauthenticated';
  end if;
  if p_technician_id is not null then
    select * into v_tech from public.technicians where id = p_technician_id and verification_status = 'verified';
    if not found then
      raise exception 'ONYX:not_found';
    end if;
    if v_tech.user_id = v_uid then
      raise exception 'ONYX:forbidden';
    end if;
    v_client := v_uid;
  else
    v_tech := public.require_my_technician(true);
    if p_job_id is not null then
      select j.client_id into v_client
        from public.job_posts j
        join public.proposals p on p.job_id = j.id and p.technician_id = v_tech.id and p.status <> 'withdrawn'
       where j.id = p_job_id;
    else
      select r.driver_id into v_client from public.service_requests r where r.id = p_request_id and r.technician_id = v_tech.id;
    end if;
    if v_client is null then
      raise exception 'ONYX:forbidden';
    end if;
  end if;

  insert into public.conversations (client_id, technician_id) values (v_client, v_tech.id)
  on conflict (client_id, technician_id) do nothing;
  select id into v_id from public.conversations where client_id = v_client and technician_id = v_tech.id;
  return v_id;
end;
$$;

create function public.my_conversations(p_id uuid default null)
returns table (
  id uuid,
  client_name text,
  technician_id uuid,
  technician_name text,
  technician_photo_url text,
  side text,
  last_message text,
  last_message_at timestamptz,
  unread integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, public.short_name(pr.full_name), t.id, t.business_name, t.photo_url, s.side, last.body,
         coalesce(last.created_at, c.created_at),
         (select count(*)::integer from public.messages m
           where m.conversation_id = c.id and m.sender <> s.side
             and m.created_at > case s.side when 'client' then c.client_read_at else c.technician_read_at end)
    from public.conversations c
    join public.technicians t on t.id = c.technician_id
    left join public.profiles pr on pr.id = c.client_id
   cross join lateral (select case when c.client_id = auth.uid() then 'client' else 'technician' end as side) s
    left join lateral (
      select m.body, m.created_at from public.messages m where m.conversation_id = c.id order by m.created_at desc limit 1
    ) last on true
   where (c.client_id = auth.uid() or t.user_id = auth.uid())
     and (p_id is null or c.id = p_id)
   order by coalesce(last.created_at, c.created_at) desc
   limit 100;
$$;

create function public.send_message(p_conversation_id uuid, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_side text;
begin
  select c.side into v_side from public.my_conversations(p_conversation_id) c;
  if v_side is null then
    raise exception 'ONYX:forbidden';
  end if;
  if (select count(*) from public.messages
       where conversation_id = p_conversation_id and sender = v_side and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'ONYX:rate_limited';
  end if;
  insert into public.messages (conversation_id, sender, body) values (p_conversation_id, v_side, btrim(p_body));
  update public.conversations
     set client_read_at = case when v_side = 'client' then clock_timestamp() else client_read_at end,
         technician_read_at = case when v_side = 'technician' then clock_timestamp() else technician_read_at end
   where id = p_conversation_id;
end;
$$;

create function public.mark_conversation_read(p_conversation_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.conversations c
     set client_read_at = case when c.client_id = auth.uid() then clock_timestamp() else c.client_read_at end,
         technician_read_at = case when c.client_id = auth.uid() then c.technician_read_at else clock_timestamp() end
   where c.id = p_conversation_id
     and (c.client_id = auth.uid() or c.technician_id = public.my_technician_id());
$$;

-- ── existing functions that now know about agreed work ───────────────────────

-- Planned work that has not started yet does not keep a technician busy.
create or replace function public.free_up_technician(p_technician_id uuid, p_request_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.technicians t
     set availability = 'available'
   where t.id = p_technician_id
     and t.availability = 'busy'
     and not exists (
       select 1 from public.service_requests r
        where r.technician_id = p_technician_id
          and r.id <> p_request_id
          and r.status not in ('completed', 'cancelled')
          and (r.source = 'sos' or r.status not in ('pending', 'accepted'))
     );
$$;

-- Work hired in the marketplace never blocks a call for help.
create or replace function public.create_service_request(
  p_category text,
  p_description text,
  p_urgency public.urgency_level,
  p_ai_summary text,
  p_vehicle jsonb,
  p_lat double precision,
  p_lng double precision,
  p_landmark text,
  p_place_label text,
  p_contact_name text,
  p_contact_phone text,
  p_requested_technician_id uuid default null
)
returns public.service_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.service_requests;
  v_active integer;
begin
  if v_uid is null then
    raise exception 'ONYX:unauthenticated';
  end if;

  -- Mirrors MAX_ACTIVE_REQUESTS_PER_DRIVER.
  select count(*) into v_active
    from public.service_requests
   where driver_id = v_uid and source = 'sos' and status not in ('completed', 'cancelled');
  if v_active >= 2 then
    raise exception 'ONYX:limit_reached';
  end if;

  if p_requested_technician_id is not null and not exists (
    select 1 from public.technicians where id = p_requested_technician_id and verification_status = 'verified'
  ) then
    raise exception 'ONYX:not_found';
  end if;

  if p_vehicle is not null and (jsonb_typeof(p_vehicle) <> 'object' or octet_length(p_vehicle::text) > 1000) then
    raise exception 'ONYX:validation';
  end if;

  for attempt in 1..5 loop
    begin
      insert into public.service_requests (
        code, driver_id, contact_name, contact_phone, requested_technician_id, category, description,
        urgency, ai_summary, vehicle, lat, lng, landmark, place_label
      ) values (
        public.generate_request_code(), v_uid, btrim(p_contact_name), p_contact_phone, p_requested_technician_id,
        p_category, coalesce(btrim(p_description), ''), coalesce(p_urgency, 'medium'),
        nullif(btrim(p_ai_summary), ''), coalesce(p_vehicle, '{}'::jsonb), p_lat, p_lng, btrim(p_landmark),
        nullif(btrim(p_place_label), '')
      )
      returning * into v_row;
      exit;
    exception when unique_violation then
      if attempt = 5 then
        raise;
      end if;
    end;
  end loop;

  perform public.log_request_event(v_row.id, 'created', 'driver');
  return v_row;
end;
$$;

create or replace function public.accept_service_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tech public.technicians := public.require_my_technician(true);
  v_req public.service_requests;
  v_minutes integer;
begin
  select * into v_req from public.service_requests where id = p_request_id for update;
  if not found then
    raise exception 'ONYX:not_found';
  end if;
  if v_req.status <> 'pending' or v_req.technician_id is not null then
    raise exception 'ONYX:conflict';
  end if;
  -- `is not distinct from`: a broadcast request has no requested technician (null), and
  -- `null = id` would make the whole condition null — i.e. silently allowed.
  if not (
    v_req.requested_technician_id is not distinct from v_tech.id
    or (
      v_req.requested_technician_id is null
      and public.distance_km(v_tech.lat, v_tech.lng, v_req.lat, v_req.lng) <= v_tech.service_radius_km
      and not exists (
        select 1 from public.request_declines d where d.request_id = v_req.id and d.technician_id = v_tech.id
      )
    )
  ) then
    raise exception 'ONYX:forbidden';
  end if;

  update public.service_requests
     set technician_id = v_tech.id, status = 'accepted', accepted_at = now()
   where id = p_request_id;

  v_minutes := greatest(0, round(extract(epoch from now() - v_req.created_at) / 60)::integer);
  update public.technicians
     set avg_response_minutes = round(
           (coalesce(avg_response_minutes, v_minutes)::numeric * accepted_count + v_minutes) / (accepted_count + 1)
         )::integer,
         accepted_count = accepted_count + 1,
         availability = case when v_req.source = 'sos' then 'busy' else availability end,
         last_seen_at = now()
   where id = v_tech.id;

  perform public.log_request_event(
    p_request_id, 'accepted', 'technician', jsonb_build_object('technicianName', v_tech.business_name)
  );
end;
$$;

-- A declined service order ends there: nobody else sells that service.
create or replace function public.decline_service_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tech public.technicians := public.require_my_technician(true);
  v_req public.service_requests;
begin
  select * into v_req from public.service_requests where id = p_request_id for update;
  if not found then
    raise exception 'ONYX:not_found';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'ONYX:invalid_transition';
  end if;

  insert into public.request_declines (request_id, technician_id)
  values (p_request_id, v_tech.id)
  on conflict do nothing;

  -- A direct request that is declined is opened to every technician nearby.
  if v_req.requested_technician_id = v_tech.id and v_req.source = 'service' then
    update public.service_requests
       set status = 'cancelled', cancelled_at = now(), cancelled_by = 'technician'
     where id = p_request_id;
    perform public.log_request_event(
      p_request_id, 'cancelled', 'technician', jsonb_build_object('technicianName', v_tech.business_name)
    );
  elsif v_req.requested_technician_id = v_tech.id then
    update public.service_requests set requested_technician_id = null where id = p_request_id;
    perform public.log_request_event(
      p_request_id, 'declined', 'technician', jsonb_build_object('technicianName', v_tech.business_name)
    );
  end if;
end;
$$;

-- Agreed work can be cancelled, not handed to somebody else.
create or replace function public.release_service_request(p_request_id uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tech public.technicians := public.require_my_technician(false);
  v_req public.service_requests := public.require_assigned_request(p_request_id, v_tech.id);
begin
  if v_req.source <> 'sos' then
    raise exception 'ONYX:forbidden';
  end if;
  if not public.can_transition(v_req.status, 'pending', 'technician') then
    raise exception 'ONYX:invalid_transition';
  end if;

  update public.service_requests
     set status = 'pending', technician_id = null, requested_technician_id = null,
         accepted_at = null, en_route_at = null,
         technician_lat = null, technician_lng = null, technician_location_at = null
   where id = p_request_id;

  insert into public.request_declines (request_id, technician_id)
  values (p_request_id, v_tech.id)
  on conflict do nothing;

  perform public.free_up_technician(v_tech.id, p_request_id);
  perform public.log_request_event(
    p_request_id, 'released', 'technician', jsonb_build_object('reason', nullif(left(btrim(coalesce(p_reason, '')), 300), ''))
  );
end;
$$;

create or replace function public.advance_service_request(p_request_id uuid, p_status public.request_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tech public.technicians := public.require_my_technician(false);
  v_req public.service_requests := public.require_assigned_request(p_request_id, v_tech.id);
begin
  if p_status not in ('en_route', 'arrived', 'in_progress') then
    raise exception 'ONYX:validation';
  end if;
  if not public.can_transition(v_req.status, p_status, 'technician') then
    raise exception 'ONYX:invalid_transition';
  end if;

  update public.service_requests
     set status = p_status,
         en_route_at = case when p_status = 'en_route' then now() else en_route_at end,
         arrived_at = case when p_status = 'arrived' then now() else arrived_at end,
         started_at = case when p_status = 'in_progress' then now() else started_at end,
         technician_lat = case when p_status = 'arrived' then null else technician_lat end,
         technician_lng = case when p_status = 'arrived' then null else technician_lng end,
         technician_location_at = case when p_status = 'arrived' then null else technician_location_at end
   where id = p_request_id;

  update public.technicians
     set last_seen_at = now(),
         availability = case when p_status = 'en_route' then 'busy' else availability end
   where id = v_tech.id;
  perform public.log_request_event(
    p_request_id,
    case p_status when 'en_route' then 'en_route' when 'arrived' then 'arrived' else 'started' end,
    'technician'
  );
end;
$$;

-- The inbox now shows what was ordered and at what price.
drop function public.technician_inbox();
create function public.technician_inbox()
returns table (
  id uuid,
  code text,
  category text,
  description text,
  urgency public.urgency_level,
  ai_summary text,
  vehicle jsonb,
  place_label text,
  approx_lat double precision,
  approx_lng double precision,
  distance_km double precision,
  is_direct boolean,
  title text,
  agreed_price integer,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.id, r.code, r.category, r.description, r.urgency, r.ai_summary, r.vehicle, r.place_label,
    round(r.lat::numeric, 2)::double precision,
    round(r.lng::numeric, 2)::double precision,
    round(public.distance_km(t.lat, t.lng, r.lat, r.lng)::numeric, 1)::double precision,
    r.requested_technician_id is not distinct from t.id,
    r.title,
    r.agreed_price,
    r.created_at
  from public.technicians t
  join public.service_requests r
    on r.status = 'pending'
   and r.technician_id is null
   and r.created_at > now() - interval '24 hours'
  where t.user_id = auth.uid()
    and t.verification_status = 'verified'
    and (
      r.requested_technician_id = t.id
      or (
        r.requested_technician_id is null
        and t.availability = 'available'
        and public.distance_km(t.lat, t.lng, r.lat, r.lng) <= t.service_radius_km
        and not exists (
          select 1 from public.request_declines d where d.request_id = r.id and d.technician_id = t.id
        )
      )
    )
  order by (r.requested_technician_id is not distinct from t.id) desc, r.created_at desc
  limit 50;
$$;

-- Alerts: a professional hears when they are hired.
create or replace function public.push_targets(p_event_id bigint)
returns table (
  subscription_id uuid,
  endpoint text,
  p256dh text,
  auth text,
  locale text,
  audience text,
  event_type text,
  actor_role public.user_role,
  request_id uuid,
  request_code text,
  category text,
  place_label text,
  distance_km double precision,
  is_direct boolean,
  technician_name text,
  amount integer,
  rating integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with ev as (
    select e.id, e.type, e.actor_id, e.actor_role, e.data,
           r.id as request_id, r.code, r.category, r.place_label, r.lat, r.lng, r.status,
           r.driver_id, r.technician_id, r.requested_technician_id
      from public.request_events e
      join public.service_requests r on r.id = e.request_id
     where e.id = p_event_id
  ),
  -- The technician the event is about: the one on the job, or the one who just stepped back.
  named as (
    select ev.*,
           coalesce(
             (select t.business_name from public.technicians t where t.id = ev.technician_id),
             ev.data ->> 'technicianName',
             (select t.business_name from public.technicians t where t.user_id = ev.actor_id limit 1)
           ) as technician_name
      from ev
  ),
  recipients as (
    -- The driver hears about each step the technician takes.
    select n.driver_id as user_id, 'driver'::text as audience, null::double precision as distance_km, false as is_direct
      from named n
     where n.type in ('accepted', 'declined', 'released', 'en_route', 'arrived', 'quote_sent', 'completed')
        or (n.type = 'cancelled' and n.actor_role in ('technician', 'admin'))
    union all
    -- The technician on the job hears about the driver's answers.
    select t.user_id, 'technician', null, false
      from named n
      join public.technicians t on t.id = n.technician_id
     where n.type in ('hired', 'quote_accepted', 'quote_declined', 'reviewed')
        or (n.type = 'cancelled' and n.actor_role in ('driver', 'admin'))
    union all
    -- A driver who picked a technician: only that technician, whatever their availability.
    select t.user_id, 'technician', public.distance_km(t.lat, t.lng, n.lat, n.lng), true
      from named n
      join public.technicians t on t.id = n.requested_technician_id
     where n.type = 'created'
       and n.status = 'pending'
       and n.technician_id is null
       and t.verification_status = 'verified'
    union all
    -- An open request: available technicians in range who haven't passed on it (the inbox rule).
    select t.user_id, 'technician', public.distance_km(t.lat, t.lng, n.lat, n.lng), false
      from named n
      join public.technicians t
        on t.verification_status = 'verified'
       and t.availability = 'available'
       and public.distance_km(t.lat, t.lng, n.lat, n.lng) <= t.service_radius_km
     where n.type in ('created', 'declined', 'released')
       and n.status = 'pending'
       and n.technician_id is null
       and n.requested_technician_id is null
       and not exists (
         select 1 from public.request_declines d where d.request_id = n.request_id and d.technician_id = t.id
       )
  )
  select s.id, s.endpoint, s.p256dh, s.auth, s.locale, rc.audience, n.type, n.actor_role, n.request_id, n.code,
         n.category, n.place_label, round(rc.distance_km::numeric, 1)::double precision, rc.is_direct,
         n.technician_name,
         case when n.type in ('quote_sent', 'quote_accepted', 'quote_declined') then (n.data ->> 'total')::integer
              when n.type = 'hired' then (n.data ->> 'amount')::integer end,
         case when n.type = 'reviewed' then (n.data ->> 'rating')::integer end
    from recipients rc
   cross join named n
    join public.push_subscriptions s on s.user_id = rc.user_id
   where rc.user_id is distinct from n.actor_id;
$$;

-- Account deletion also removes job posts, proposals, services and conversations.
create or replace function public.delete_my_account(p_dry_run boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tech public.technicians;
begin
  if v_uid is null then
    raise exception 'ONYX:unauthenticated';
  end if;
  -- ONYX team accounts are removed by another admin, never from the app.
  if public.is_admin() then
    raise exception 'ONYX:forbidden';
  end if;
  select * into v_tech from public.technicians where user_id = v_uid for update;

  -- Someone may be on the way or working on the car: that job has to end first.
  if exists (
    select 1 from public.service_requests r
     where r.status not in ('completed', 'cancelled')
       and (r.driver_id = v_uid or (v_tech.id is not null and r.technician_id = v_tech.id))
  ) then
    raise exception 'ONYX:conflict';
  end if;
  if p_dry_run then
    return;
  end if;

  -- Requests that never completed carry no payment: they go entirely.
  delete from public.service_requests where driver_id = v_uid and status <> 'completed';

  -- Completed jobs stay for the technician's history and the commission accounting.
  update public.service_requests
     set driver_id = null,
         contact_name = 'Compte supprimé',
         contact_phone = null,
         description = '',
         ai_summary = null,
         -- The vehicle type (car, motorbike…) isn't personal; make, model and plate are.
         vehicle = case when vehicle ? 'type' then jsonb_build_object('type', vehicle -> 'type') else '{}'::jsonb end,
         landmark = 'Compte supprimé',
         -- A job title is the client's own words; a service title is the technician's.
         title = case when source = 'job' then null else title end,
         lat = round(lat::numeric, 2)::double precision,
         lng = round(lng::numeric, 2)::double precision,
         cancel_reason = null
   where driver_id = v_uid;

  -- Ratings keep counting for the technician; the reviewer's name and words go.
  update public.reviews set reviewer_name = '', comment = null where driver_id = v_uid;

  if v_tech.id is not null then
    delete from public.technician_documents where technician_id = v_tech.id;
    delete from public.proposals where technician_id = v_tech.id;
    delete from public.services where technician_id = v_tech.id;
    delete from public.conversations where technician_id = v_tech.id;
    update public.technicians
       set user_id = null,
           business_name = 'Compte supprimé',
           owner_name = 'Compte supprimé',
           bio = null,
           phone = null,
           whatsapp = null,
           address = null,
           photo_url = null,
           opening_hours = null,
           years_experience = null,
           lat = round(lat::numeric, 2)::double precision,
           lng = round(lng::numeric, 2)::double precision,
           verification_status = 'suspended',
           verification_note = 'Compte supprimé par son titulaire.',
           availability = 'offline'
     where id = v_tech.id;
  end if;

  -- The profile, saved devices, job posts and conversations go with the sign-in account (foreign keys cascade).
  delete from auth.users where id = v_uid;
end;
$$;

-- ── privileges ───────────────────────────────────────────────────────────────

revoke execute on function
  public.short_name(text), public.specialty_category(text), public.job_listing(public.job_posts), public.require_my_job(uuid),
  public.valid_service_tiers(jsonb), public.count_service_order(), public.technician_inbox(),
  public.create_job_post(jsonb), public.close_job_post(uuid), public.review_proposal(uuid, text), public.hire_proposal(uuid, integer),
  public.technician_jobs(uuid), public.my_proposals(), public.submit_proposal(uuid, integer, text, integer, text), public.withdraw_proposal(uuid),
  public.save_service(jsonb, uuid), public.set_service_active(uuid, boolean), public.order_service(uuid, text, jsonb),
  public.open_conversation(uuid, uuid, uuid), public.my_conversations(uuid), public.send_message(uuid, text), public.mark_conversation_read(uuid)
from public, anon, authenticated;

grant execute on function
  public.technician_inbox(),
  public.create_job_post(jsonb), public.close_job_post(uuid), public.review_proposal(uuid, text), public.hire_proposal(uuid, integer),
  public.technician_jobs(uuid), public.my_proposals(), public.submit_proposal(uuid, integer, text, integer, text), public.withdraw_proposal(uuid),
  public.save_service(jsonb, uuid), public.set_service_active(uuid, boolean), public.order_service(uuid, text, jsonb),
  public.open_conversation(uuid, uuid, uuid), public.my_conversations(uuid), public.send_message(uuid, text), public.mark_conversation_read(uuid)
to authenticated;
