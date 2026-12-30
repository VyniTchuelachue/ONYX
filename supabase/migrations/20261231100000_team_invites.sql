-- Joining the ONYX team by invitation: a private link, for one email address, valid a week.
-- The link is the proof. Sign-up may not check addresses (people are signed in at once), so
-- access is never given to "the account using this address": anyone could have opened it.

create table public.team_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(btrim(email)) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  level text not null check (level in ('owner', 'admin', 'manager')),
  -- Only a fingerprint of the code: reading this table opens nothing.
  code_hash text not null unique,
  invited_by uuid references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz
);
create unique index team_invites_one_open on public.team_invites (email) where accepted_at is null;
create index team_invites_invited_by_idx on public.team_invites (invited_by);
alter table public.team_invites enable row level security;
revoke all on public.team_invites from public, anon, authenticated;

create function public.invite_code_hash(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(sha256(convert_to(coalesce(p_code, ''), 'UTF8')), 'hex');
$$;

/** Stores the invitation and returns its code, which is not kept anywhere. */
create function public.new_team_invite(p_email text, p_level text, p_by uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_email text := lower(btrim(p_email));
begin
  if v_email is null or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or p_level is null or p_level not in ('owner', 'admin', 'manager') then
    raise exception 'ONYX:validation';
  end if;
  if exists (select 1 from public.technicians t join auth.users u on u.id = t.user_id where lower(u.email) = v_email) then
    raise exception 'ONYX:conflict';
  end if;
  -- A new invitation replaces the previous one.
  delete from public.team_invites where email = v_email and accepted_at is null;
  insert into public.team_invites (email, level, code_hash, invited_by) values (v_email, p_level, public.invite_code_hash(v_code), p_by);
  return v_code;
end;
$$;

create function public.invite_to_team(p_email text, p_level text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_team_admin() then
    raise exception 'ONYX:forbidden';
  end if;
  perform public.require_team_change(null, p_level);
  if exists (select 1 from public.profiles p join auth.users u on u.id = p.id where lower(u.email) = lower(btrim(p_email)) and p.role = 'admin') then
    raise exception 'ONYX:email_taken';
  end if;
  return public.new_team_invite(p_email, p_level, auth.uid());
end;
$$;

/** From the Supabase SQL editor only: a link for an owner who has no account yet. */
create function public.invite_owner(p_email text)
returns text
language sql
set search_path = ''
as $$
  select 'https://www.onyxrepair.online/invitation?code=' || public.new_team_invite(p_email, 'owner', null);
$$;

create function public.team_invitations()
returns table (id uuid, email text, level text, invited_by text, created_at timestamptz, expires_at timestamptz)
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
    select i.id, i.email, i.level, p.full_name, i.created_at, i.expires_at
      from public.team_invites i
      left join public.profiles p on p.id = i.invited_by
     where i.accepted_at is null and i.expires_at > now()
     order by i.created_at desc;
end;
$$;

create function public.cancel_team_invite(p_id uuid)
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
  select level into v_level from public.team_invites where id = p_id and accepted_at is null for update;
  if not found then
    raise exception 'ONYX:not_found';
  end if;
  perform public.require_team_change(null, v_level);
  delete from public.team_invites where id = p_id;
end;
$$;

/** The open invitation behind a code, if whoever sent it may still give that level. */
create function public.open_invite(p_code text)
returns setof public.team_invites
language sql
stable
security definer
set search_path = ''
as $$
  select i.*
    from public.team_invites i
    left join public.profiles p on p.id = i.invited_by
   where i.code_hash = public.invite_code_hash(p_code)
     and i.accepted_at is null
     and i.expires_at > now()
     and (i.invited_by is null or p.team_level = 'owner' or (p.team_level = 'admin' and i.level <> 'owner'));
$$;

/** What the person holding the link may read before signing in. */
create function public.team_invitation(p_code text)
returns table (email text, level text, invited_by text, expires_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select i.email, i.level, p.full_name, i.expires_at
    from public.open_invite(p_code) i
    left join public.profiles p on p.id = i.invited_by;
$$;

create function public.accept_team_invite(p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_invite public.team_invites;
  v_email text;
  v_level text;
begin
  if v_uid is null then
    raise exception 'ONYX:unauthenticated';
  end if;
  perform pg_advisory_xact_lock(hashtext('onyx_team'));
  select * into v_invite from public.open_invite(p_code);
  if not found then
    raise exception 'ONYX:not_found';
  end if;
  select lower(u.email) into v_email from auth.users u where u.id = v_uid;
  if v_email is distinct from v_invite.email then
    raise exception 'ONYX:forbidden';
  end if;
  if exists (select 1 from public.technicians where user_id = v_uid) then
    raise exception 'ONYX:conflict';
  end if;

  -- Someone else may have opened an account with this address before, and Google joins the
  -- two. After signing in with Google, no older password or session keeps working.
  if jsonb_path_exists(coalesce(auth.jwt() -> 'amr', '[]'::jsonb), '$[*] ? (@.method == "oauth")') then
    update auth.users set encrypted_password = null where id = v_uid;
  end if;
  delete from auth.sessions where user_id = v_uid and id::text is distinct from auth.jwt() ->> 'session_id';

  -- Never lowers the level of someone already in the team.
  select team_level into v_level from public.profiles where id = v_uid for update;
  if v_level is null or array_position(array['owner', 'admin', 'manager'], v_invite.level) < array_position(array['owner', 'admin', 'manager'], v_level) then
    v_level := v_invite.level;
  end if;
  update public.profiles
     set role = 'admin', team_level = v_level,
         team_added_by = coalesce(team_added_by, v_invite.invited_by), team_added_at = coalesce(team_added_at, now())
   where id = v_uid;
  update public.team_invites set accepted_at = now() where id = v_invite.id;
  return v_level;
end;
$$;

-- Changing a level now only concerns people already in the team; everyone else is invited.
create or replace function public.set_team_level(p_email text, p_level text)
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
  select p.* into v_target
    from public.profiles p
    join auth.users u on u.id = p.id
   where lower(u.email) = lower(btrim(p_email)) and p.role = 'admin'
     for update of p;
  if not found then
    raise exception 'ONYX:not_found';
  end if;
  perform public.require_team_change(v_target.team_level, p_level);
  update public.profiles set team_level = p_level where id = v_target.id;
end;
$$;

-- ── Finding anyone or anything from the administration ──────────────────────
create function public.admin_search(p_text text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  q text := lower(btrim(coalesce(p_text, '')));
  -- "6 99 12 34 56" finds +237699123456.
  digits text := regexp_replace(q, '\D', '', 'g');
begin
  if not public.is_admin() then
    raise exception 'ONYX:forbidden';
  end if;
  if char_length(q) < 2 then
    return '{"people": [], "technicians": [], "requests": []}'::jsonb;
  end if;
  return jsonb_build_object(
    'people', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select p.id, p.full_name, p.email, p.phone, p.created_at from public.profiles p
       where p.role = 'driver' and (
         position(q in lower(p.full_name)) > 0 or position(q in lower(coalesce(p.email, ''))) > 0
         or (char_length(digits) >= 4 and position(digits in coalesce(p.phone, '')) > 0))
       order by p.created_at desc limit 6) x),
    'technicians', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select t.id, t.business_name, t.owner_name, t.area, t.photo_url, t.verification_status from public.technicians t
       where position(q in lower(t.business_name)) > 0 or position(q in lower(t.owner_name)) > 0
          or (char_length(digits) >= 4 and position(digits in coalesce(t.phone, '')) > 0)
       order by t.created_at desc limit 6) x),
    'requests', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select r.id, r.code, r.title, r.category, r.contact_name, r.status, r.created_at from public.service_requests r
       where position(q in lower(r.code)) > 0 or position(q in lower(r.contact_name)) > 0 or position(q in lower(coalesce(r.title, ''))) > 0
          or (char_length(digits) >= 4 and position(digits in coalesce(r.contact_phone, '')) > 0)
       order by r.created_at desc limit 6) x)
  );
end;
$$;

revoke execute on function
  public.invite_code_hash(text), public.new_team_invite(text, text, uuid), public.invite_to_team(text, text), public.invite_owner(text),
  public.team_invitations(), public.cancel_team_invite(uuid), public.open_invite(text), public.team_invitation(text),
  public.accept_team_invite(text), public.admin_search(text)
from public, anon, authenticated;
revoke execute on function public.new_team_invite(text, text, uuid), public.invite_owner(text), public.open_invite(text) from service_role;
grant execute on function
  public.invite_to_team(text, text), public.team_invitations(), public.cancel_team_invite(uuid), public.accept_team_invite(text), public.admin_search(text)
to authenticated;
grant execute on function public.team_invitation(text) to anon, authenticated;
