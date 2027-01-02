/**
 * Runs the Supabase migrations + seed in an embedded Postgres (PGlite) with the
 * Supabase roles stubbed, then exercises the security rules and the job lifecycle
 * end to end as different users.
 *
 *   npm run db:test
 */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { REQUEST_STATUSES, USER_ROLES, canTransition } from '@onyx/core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const db = new PGlite();

const SUPABASE_STUBS = `
  create role anon nologin noinherit;
  create role authenticated nologin noinherit;
  create role service_role nologin noinherit bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

  create schema auth;
  grant usage on schema auth to anon, authenticated, service_role;
  create table auth.users (
    id uuid primary key,
    email text,
    email_confirmed_at timestamptz default now(),
    encrypted_password text,
    raw_user_meta_data jsonb,
    created_at timestamptz default now()
  );
  create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users (id) on delete cascade);
  create function auth.jwt() returns jsonb language sql stable as $$
    select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
  $$;
  grant execute on function auth.jwt() to anon, authenticated, service_role;
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant execute on function auth.uid() to anon, authenticated, service_role;

  create publication supabase_realtime;

  create schema storage;
  grant usage on schema storage to anon, authenticated, service_role;
  create table storage.buckets (
    id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]
  );
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$
    select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1]
  $$;
`;

// ── tiny test harness ────────────────────────────────────────────────────────
let passed = 0;
let failed = 0;
function ok(cond: unknown, label: string) {
  if (cond) {
    passed++;
    console.log(`  \x1b[32m✓\x1b[0m ${label}`);
  } else {
    failed++;
    console.log(`  \x1b[31m✗ ${label}\x1b[0m`);
  }
}

type Row = Record<string, any>;

/** Run SQL as a given user (null = anonymous visitor). */
async function as(uid: string | null, sql: string, params: unknown[] = []): Promise<Row[]> {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid ?? ''}', false);`);
  await db.exec(`set role ${uid ? 'authenticated' : 'anon'};`);
  try {
    const res = await db.query<Row>(sql, params);
    return res.rows;
  } finally {
    await db.exec('reset role;');
  }
}

/** Run SQL as the app server (service role), e.g. the alert sender. */
async function asService(sql: string, params: unknown[] = []): Promise<Row[]> {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false); set role service_role;`);
  try {
    const res = await db.query<Row>(sql, params);
    return res.rows;
  } finally {
    await db.exec('reset role;');
  }
}

async function expectError(uid: string | null, sql: string, params: unknown[], pattern: RegExp, label: string) {
  try {
    await as(uid, sql, params);
    ok(false, `${label} (no error raised)`);
  } catch (e) {
    const msg = (e as Error).message;
    ok(pattern.test(msg), `${label} → ${msg.slice(0, 80)}`);
  }
}

async function createUser(email: string, fullName: string): Promise<string> {
  const id = crypto.randomUUID();
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [
    id,
    email,
    JSON.stringify({ full_name: fullName, phone: '+237699000000', locale: 'fr' }),
  ]);
  return id;
}

const TECH1 = '00000000-0000-4000-8000-000000000001';
const PENDING_TECH = '00000000-0000-4000-8000-000000000016'; // n = 22

const createRequestSql = `
  select * from public.create_service_request(
    p_category => $1, p_description => 'Clics au démarrage', p_urgency => 'medium', p_ai_summary => 'Batterie probable',
    p_vehicle => '{"type":"car","make":"Toyota"}'::jsonb, p_lat => $2, p_lng => $3, p_landmark => 'Face à la pharmacie',
    p_place_label => 'Akwa, Douala', p_contact_name => 'Arielle Ekambi', p_contact_phone => '+237699000000',
    p_requested_technician_id => $4)`;

async function main() {
  console.log('Applying Supabase stubs, migrations and seed…');
  await db.exec(SUPABASE_STUBS);
  const migrationsDir = path.join(root, 'supabase', 'migrations');
  for (const file of readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(path.join(migrationsDir, file), 'utf8'));
    console.log(`  applied ${file}`);
  }
  await db.exec(readFileSync(path.join(root, 'supabase', 'seed.sql'), 'utf8'));

  console.log('\nRules shared with the apps');
  let mismatches = 0;
  for (const from of REQUEST_STATUSES) {
    for (const to of REQUEST_STATUSES) {
      for (const actor of USER_ROLES) {
        const res = await db.query<{ ok: boolean }>(`select public.can_transition($1, $2, $3) as ok`, [from, to, actor]);
        if (res.rows[0]!.ok !== canTransition(from, to, actor)) {
          mismatches++;
          console.log(`    mismatch: ${actor} ${from} → ${to}`);
        }
      }
    }
  }
  ok(mismatches === 0, `SQL and TypeScript agree on all ${REQUEST_STATUSES.length ** 2 * USER_ROLES.length} status transitions`);

  const driverA = await createUser('arielle@example.cm', 'Arielle Ekambi');
  const driverB = await createUser('franck@example.cm', 'Franck Tchatchoua');
  const techUser = await createUser('jeanpaul@example.cm', 'Jean-Paul Mbarga');
  const newTechUser = await createUser('lionel@example.cm', 'Lionel Kotto');
  const adminUser = await createUser('ops@example.cm', 'Ops');
  await db.query(`update public.technicians set user_id = $1 where id = $2`, [techUser, TECH1]);
  await db.query(`select public.make_owner('OPS@example.cm')`);

  console.log('\nProfiles');
  const profile = await as(driverA, `select * from public.profiles`);
  ok(profile.length === 1 && profile[0]!.full_name === 'Arielle Ekambi' && profile[0]!.role === 'driver', 'sign-up creates a driver profile, users see only their own');
  await expectError(driverA, `update public.profiles set role = 'admin' where id = auth.uid()`, [], /permission denied/, 'drivers cannot promote themselves');
  await as(driverA, `update public.profiles set full_name = 'Arielle E.' where id = auth.uid()`);
  ok((await as(driverA, `select full_name from public.profiles`))[0]!.full_name === 'Arielle E.', 'users can rename themselves');
  await as(driverA, `update public.profiles set full_name = 'Arielle Ekambi' where id = auth.uid()`);
  ok((await as(adminUser, `select count(*)::int as n from public.profiles`))[0]!.n === 5, 'admins read every profile');

  console.log('\nPublic directory');
  const visible = await as(null, `select count(*)::int as n from public.technicians`);
  ok(visible[0]!.n === 31, `anonymous visitors see only verified technicians (${visible[0]!.n})`);
  await expectError(null, `select user_id from public.technicians`, [], /permission denied/, 'private columns are hidden');
  const nearby = await as(null, `select id, business_name, distance_km from public.nearby_technicians(4.0525, 9.6963, 5)`);
  ok(nearby.length > 3 && nearby[0]!.id === TECH1, `nearby_technicians sorts by distance (${nearby.length} within 5 km of Akwa)`);
  ok(nearby.every((r, i) => i === 0 || r.distance_km >= nearby[i - 1]!.distance_km), 'distances are ascending');
  const tyres = await as(null, `select specialties from public.nearby_technicians(4.0525, 9.6963, 30, 'tires')`);
  ok(tyres.length > 0 && tyres.every((r) => r.specialties.includes('tires')), 'specialty filter works');
  const n3 = await as(null, `select city from public.nearby_technicians(3.85, 10.5, 15, null, false, 'douala-yaounde')`);
  ok(n3.length >= 4 && n3.some((r) => r.city === 'Pouma'), `corridor filter lists the Douala–Yaoundé road (${n3.length})`);
  const reviewsAnon = await as(null, `select id, rating from public.reviews`);
  ok(Array.isArray(reviewsAnon), 'reviews are public');
  await expectError(null, `select driver_id from public.reviews`, [], /permission denied/, "reviewers' account ids are hidden");
  await expectError(null, `select * from public.create_service_request('battery','x','medium',null,'{}',4,9,'abc','x','Name','+237699000000')`, [], /permission denied/, 'anonymous visitors cannot create requests');

  console.log('\nDirect request → full job');
  const [req] = await as(driverA, createRequestSql, ['battery', 4.0531, 9.7002, TECH1]);
  ok(req && req.status === 'pending' && /^ONX-[2-9A-HJ-KM-NP-Z]{5}$/.test(req.code), `driver creates a request (${req?.code})`);
  ok((await as(driverB, `select count(*)::int as n from public.service_requests`))[0]!.n === 0, "other drivers can't see it");
  ok((await as(techUser, `select count(*)::int as n from public.service_requests`))[0]!.n === 0, "the technician can't read it before accepting");
  const inbox = await as(techUser, `select * from public.technician_inbox()`);
  ok(inbox.length === 1 && inbox[0]!.is_direct === true, 'it reaches the requested technician’s inbox');
  ok(inbox[0] && !('contact_phone' in inbox[0]) && Number(inbox[0].approx_lat) === 4.05, 'inbox withholds phone and exact position');

  await as(newTechUser, `select * from public.register_technician($1::jsonb)`, [
    JSON.stringify({
      businessName: 'Garage Test',
      ownerName: 'Lionel Kotto',
      phone: '+237677000000',
      specialties: ['mechanic'],
      vehicleTypes: ['car'],
      location: { lat: 4.06, lng: 9.76 },
      area: 'Beedi',
      city: 'Douala',
      corridors: [],
      serviceRadiusKm: 10,
      mobileService: true,
      hasTowTruck: false,
    }),
  ]);
  const newTech = await as(newTechUser, `select * from public.get_my_technician()`);
  ok(newTech.length === 1 && newTech[0]!.verification_status === 'pending', 'technicians self-register as pending');
  ok((await as(newTechUser, `select role from public.profiles`))[0]!.role === 'technician', 'registering grants the technician role');
  ok((await as(newTechUser, `select * from public.technician_inbox()`)).length === 0, 'unverified technicians receive nothing');
  await expectError(newTechUser, `select public.accept_service_request($1)`, [req!.id], /ONYX:forbidden/, 'unverified technicians cannot accept');
  await expectError(driverA, `select public.accept_service_request($1)`, [req!.id], /ONYX:forbidden/, 'drivers cannot accept');

  await as(techUser, `select public.accept_service_request($1)`, [req!.id]);
  const accepted = await as(driverA, `select status, technician_id from public.service_requests where id = $1`, [req!.id]);
  ok(accepted[0]!.status === 'accepted' && accepted[0]!.technician_id === TECH1, 'technician accepts');
  ok((await as(techUser, `select count(*)::int as n from public.service_requests`))[0]!.n === 1, 'now the technician can read it');
  ok((await as(null, `select availability from public.technicians where id = $1`, [TECH1]))[0]!.availability === 'busy', 'accepting marks the technician busy');
  await expectError(techUser, `select public.accept_service_request($1)`, [req!.id], /ONYX:conflict/, 'a request cannot be accepted twice');
  await expectError(techUser, `select public.advance_service_request($1, 'arrived')`, [req!.id], /ONYX:invalid_transition/, 'steps cannot be skipped');
  await expectError(driverA, `select public.advance_service_request($1, 'en_route')`, [req!.id], /ONYX:forbidden/, 'drivers cannot move the job forward');

  await as(techUser, `select public.update_job_location($1, 4.05, 9.70)`, [req!.id]);
  await as(techUser, `select public.advance_service_request($1, 'en_route')`, [req!.id]);
  const live = await as(driverA, `select technician_lat from public.service_requests where id = $1`, [req!.id]);
  ok(Number(live[0]!.technician_lat) === 4.05, 'driver sees the shared position while en route');
  await as(techUser, `select public.advance_service_request($1, 'arrived')`, [req!.id]);
  await as(techUser, `select public.save_diagnosis($1, 'Batterie HS')`, [req!.id]);

  const items = JSON.stringify([
    { label: 'Batterie 70 Ah', kind: 'part', quantity: 1, unitPrice: 55000, total: 1 },
    { label: 'Pose', kind: 'labour', quantity: 2, unitPrice: 1500 },
  ]);
  const [quote1] = await as(techUser, `select * from public.send_quote($1, $2::jsonb, 'Garantie 6 mois')`, [req!.id, items]);
  ok(quote1!.total === 58000, `quote totals are computed by the database (${quote1!.total} FCFA)`);
  await expectError(techUser, `select * from public.send_quote($1, $2::jsonb)`, [req!.id, JSON.stringify([{ label: 'x', kind: 'gift', quantity: 1, unitPrice: 10 }])], /ONYX:validation/, 'invalid quote lines are rejected');
  await expectError(driverB, `select public.respond_to_quote($1, true)`, [quote1!.id], /ONYX:forbidden/, "other drivers can't answer the quote");
  await as(driverA, `select public.respond_to_quote($1, false)`, [quote1!.id]);
  ok((await as(driverA, `select status from public.service_requests where id = $1`, [req!.id]))[0]!.status === 'arrived', 'declining a quote sends the job back to "on site"');
  const [quote2] = await as(techUser, `select * from public.send_quote($1, $2::jsonb)`, [req!.id, JSON.stringify([{ label: 'Batterie 70 Ah', kind: 'part', quantity: 1, unitPrice: 52000 }])]);
  await as(driverA, `select public.respond_to_quote($1, true)`, [quote2!.id]);
  ok((await as(driverA, `select status from public.service_requests where id = $1`, [req!.id]))[0]!.status === 'in_progress', 'accepting the quote starts the work');
  const quotes = await as(driverA, `select status from public.quotes where request_id = $1 order by created_at`, [req!.id]);
  ok(quotes.map((q) => q.status).join(',') === 'declined,accepted', 'quote history is kept');

  await as(techUser, `select public.complete_service_request($1, 'mtn_momo', 52000)`, [req!.id]);
  const pay = await as(driverA, `select amount, commission, method, status from public.payments`);
  ok(pay.length === 1 && pay[0]!.commission === 5200 && pay[0]!.status === 'paid', 'completion records the payment and 10% commission');
  ok((await as(driverB, `select count(*)::int as n from public.payments`))[0]!.n === 0, "payments are private");
  ok((await as(null, `select availability from public.technicians where id = $1`, [TECH1]))[0]!.availability === 'available', 'technician is available again');

  const before = (await as(null, `select rating_avg, rating_count from public.technicians where id = $1`, [TECH1]))[0]!;
  await as(driverA, `select public.submit_review($1, 4, 'Rapide et propre', array['punctual','fair_price'])`, [req!.id]);
  const after = (await as(null, `select rating_avg, rating_count from public.technicians where id = $1`, [TECH1]))[0]!;
  ok(after.rating_count === before.rating_count + 1, `rating updated (${before.rating_avg} → ${after.rating_avg})`);
  const pub = await as(null, `select reviewer_name, rating from public.reviews where request_id = $1`, [req!.id]);
  ok(pub[0]!.reviewer_name === 'Arielle E.', 'public reviews show "First L." only');
  await expectError(driverA, `select public.submit_review($1, 5)`, [req!.id], /ONYX:conflict/, 'one review per job');
  const events = await as(driverA, `select type from public.request_events where request_id = $1 order by id`, [req!.id]);
  ok(events.length >= 10 && events[0]!.type === 'created' && events.at(-1)!.type === 'reviewed', `full history is recorded (${events.length} events)`);
  ok((await as(driverB, `select count(*)::int as n from public.request_events`))[0]!.n === 0, "other drivers can't read the history");

  console.log('\nBroadcast requests');
  const [b1] = await as(driverB, createRequestSql, ['flat_tire', 4.0555, 9.7031, null]);
  let techInbox = await as(techUser, `select id, is_direct from public.technician_inbox()`);
  ok(techInbox.some((r) => r.id === b1!.id && r.is_direct === false), 'nearby available technicians see broadcast requests');
  await as(techUser, `select public.decline_service_request($1)`, [b1!.id]);
  techInbox = await as(techUser, `select id from public.technician_inbox()`);
  ok(!techInbox.some((r) => r.id === b1!.id), 'declined requests disappear from that inbox');
  await expectError(techUser, `select public.accept_service_request($1)`, [b1!.id], /ONYX:forbidden/, 'and cannot be accepted after declining');

  const [b2] = await as(driverB, createRequestSql, ['engine', 4.0555, 9.7031, null]);
  await expectError(driverB, createRequestSql, ['fuel', 4.0555, 9.7031, null], /ONYX:limit_reached/, 'drivers are limited to 2 open requests');
  await as(techUser, `select public.accept_service_request($1)`, [b2!.id]);
  await as(techUser, `select public.release_service_request($1, 'Pièce indisponible')`, [b2!.id]);
  const released = await as(driverB, `select status, technician_id from public.service_requests where id = $1`, [b2!.id]);
  ok(released[0]!.status === 'pending' && released[0]!.technician_id === null, 'a technician can withdraw; the request reopens');
  await as(driverB, `select public.cancel_service_request($1, 'Réglé')`, [b2!.id]);
  ok((await as(driverB, `select status, cancelled_by from public.service_requests where id = $1`, [b2!.id]))[0]!.cancelled_by === 'driver', 'drivers can cancel');
  await expectError(driverB, `select public.cancel_service_request($1, 'x')`, [b2!.id], /ONYX:invalid_transition/, 'a cancelled request stays cancelled');

  console.log('\nTechnician & admin tools');
  const stats = (await as(techUser, `select public.technician_stats() as s`))[0]!.s;
  ok(stats.jobsThisMonth === 1 && stats.revenueThisMonth === 52000 && stats.commissionDue === 5200, 'technician stats add up');
  await expectError(driverA, `select public.admin_metrics()`, [], /ONYX:forbidden/, 'non-admins cannot read metrics');
  const metrics = (await as(adminUser, `select public.admin_metrics() as m`))[0]!.m;
  ok(metrics.requests.last30d === 3 && metrics.requests.completed30d === 1 && metrics.daily.length === 14, 'admin metrics are computed');
  ok(metrics.revenue.gmv30d === 52000 && metrics.technicians.pending === 3, 'revenue and verification queue are counted');
  const queue = await as(adminUser, `select id, user_id from public.admin_technicians('pending')`);
  ok(queue.length === 3, 'admins list listings waiting for review (with private columns)');
  await expectError(adminUser, `select public.admin_set_verification($1, 'rejected')`, [PENDING_TECH], /ONYX:validation/, 'rejecting requires a reason');
  await as(adminUser, `select public.admin_set_verification($1, 'verified')`, [PENDING_TECH]);
  ok((await as(null, `select count(*)::int as n from public.technicians`))[0]!.n === 32, 'verified listings appear in the public directory');
  await expectError(techUser, `select public.admin_set_verification($1, 'verified')`, [PENDING_TECH], /ONYX:forbidden/, 'technicians cannot verify listings');
  const perf = await as(adminUser, `select * from public.admin_technician_performance()`);
  ok(perf[0]!.technician_id === TECH1 && Number(perf[0]!.revenue_30d) === 52000, 'performance ranks technicians by revenue');
  const payId = (await as(adminUser, `select id from public.payments`))[0]!.id;
  await as(adminUser, `select public.admin_settle_commission($1)`, [payId]);
  ok((await as(techUser, `select public.technician_stats() as s`))[0]!.s.commissionDue === 0, 'settling a commission clears what the technician owes');

  console.log('\nPhone alerts');
  const driverC = await createUser('awa@example.cm', 'Awa Ngo');
  const device = (n: number) => [`https://push.example.net/send/device-${n}`, 'B'.repeat(87), 'A'.repeat(22)];
  const lastEvent = async (requestId: string, type: string) =>
    (await asService(`select id from public.request_events where request_id = $1 and type = $2 order by id desc limit 1`, [requestId, type]))[0]!.id;
  const targets = async (requestId: string, type: string) => asService(`select * from public.push_targets($1)`, [await lastEvent(requestId, type)]);

  await as(driverC, `select public.save_push_subscription($1, $2, $3, 'en')`, device(1));
  await as(techUser, `select public.save_push_subscription($1, $2, $3, 'fr')`, device(2));
  await as(driverC, `select public.save_push_subscription($1, $2, $3, 'en')`, device(1));
  ok((await asService(`select count(*)::int as n from public.push_subscriptions`))[0]!.n === 2, 'saving the same device twice keeps one entry');
  await expectError(driverC, `select * from public.push_subscriptions`, [], /permission denied/, 'apps cannot read saved devices');
  await expectError(techUser, `select * from public.push_targets(1)`, [], /permission denied/, 'only the server can ask who to alert');
  await expectError(null, `select public.save_push_subscription($1, $2, $3)`, device(3), /permission denied/, 'visitors cannot save devices');
  await expectError(driverC, `select public.save_push_subscription('http://insecure.example/x', $1, $2)`, device(4).slice(1), /check constraint/, 'push addresses must be HTTPS');

  const techName = (await as(null, `select business_name from public.technicians where id = $1`, [TECH1]))[0]!.business_name;
  const [open] = await as(driverC, createRequestSql, ['flat_tire', 4.0531, 9.7002, null]);
  const offer = await targets(open!.id, 'created');
  ok(
    offer.length === 1 && offer[0]!.audience === 'technician' && offer[0]!.endpoint === device(2)[0] && offer[0]!.distance_km !== null,
    'an open request alerts technicians in range, not the driver who sent it',
  );
  await as(techUser, `select public.accept_service_request($1)`, [open!.id]);
  const acceptedAlert = await targets(open!.id, 'accepted');
  ok(
    acceptedAlert.length === 1 && acceptedAlert[0]!.audience === 'driver' && acceptedAlert[0]!.locale === 'en' && acceptedAlert[0]!.technician_name === techName,
    'the driver hears who accepted, in their language',
  );
  await as(driverC, `select public.cancel_service_request($1, 'Réparé seul')`, [open!.id]);
  const cancelAlert = await targets(open!.id, 'cancelled');
  ok(cancelAlert.length === 1 && cancelAlert[0]!.audience === 'technician', 'the technician hears when the driver cancels');

  const [direct] = await as(driverC, createRequestSql, ['battery', 4.0531, 9.7002, '00000000-0000-4000-8000-000000000002']);
  ok((await targets(direct!.id, 'created')).length === 0, 'a request addressed to one technician alerts nobody else');
  await as(driverC, `select public.cancel_service_request($1, 'Plus besoin')`, [direct!.id]);

  await as(driverA, `select public.save_push_subscription($1, $2, $3, 'fr')`, device(1));
  const moved = await asService(`select user_id from public.push_subscriptions where endpoint = $1`, [device(1)[0]]);
  ok(moved[0]!.user_id === driverA, 'a phone that changes hands alerts its new owner only');
  await as(driverA, `select public.delete_push_subscription($1)`, [device(1)[0]]);
  await as(driverC, `select public.delete_push_subscription($1)`, [device(2)[0]]);
  const left = await asService(`select endpoint from public.push_subscriptions`);
  ok(left.length === 1 && left[0]!.endpoint === device(2)[0], 'signing out forgets the device, and nobody can remove another person’s');

  console.log('\nContinue with Google');
  const googleUser = crypto.randomUUID();
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [
    googleUser,
    'awa.ngo@gmail.com',
    JSON.stringify({ name: 'Awa Ngo', locale: 'en-GB', avatar_url: 'https://lh3.googleusercontent.com/a/x', email_verified: true }),
  ]);
  const googleProfile = (await as(googleUser, `select full_name, locale, role, phone from public.profiles`))[0]!;
  ok(googleProfile.full_name === 'Awa Ngo' && googleProfile.locale === 'en' && googleProfile.role === 'driver' && googleProfile.phone === null, 'a Google account gets a profile with its name and language');

  console.log('\nMarketplace: jobs and proposals');
  const client = await createUser('carine@example.cm', 'Carine Mbappe');
  const tech2User = await createUser('sylvie@example.cm', 'Sylvie Talla');
  const TECH2 = '00000000-0000-4000-8000-000000000002';
  await db.query(`update public.technicians set user_id = $1 where id = $2`, [tech2User, TECH2]);
  await db.query(`update public.profiles set role = 'technician' where id = $1`, [tech2User]);
  const visit = {
    vehicle: { type: 'car', make: 'Toyota', plate: 'LT 123 AB' },
    location: { lat: 4.0531, lng: 9.7002 },
    landmark: 'Face à la pharmacie',
    placeLabel: 'Akwa, Douala',
    contactName: 'Carine Mbappe',
    contactPhone: '+237699112233',
  };
  const jobData = { ...visit, title: 'Changer les plaquettes avant', description: 'Elles grincent depuis une semaine, je suis à Akwa.', specialty: 'mechanic', budget: 35000, timing: 'this_week' };
  const postJob = (uid: string | null, data: unknown = jobData) => as(uid, `select * from public.create_job_post($1::jsonb)`, [JSON.stringify(data)]);
  await expectError(null, `select public.create_job_post('{}'::jsonb)`, [], /permission denied/, 'visitors cannot post a job');
  await expectError(client, `select public.create_job_post($1::jsonb)`, [JSON.stringify({ ...jobData, title: 'Court' })], /check constraint/, 'a job needs a real title');
  const [job] = await postJob(client);
  ok(job?.status === 'open' && job.budget === 35000, 'a client posts a job');
  ok((await as(techUser, `select count(*)::int as n from public.job_posts`))[0]!.n === 0, 'professionals cannot read the table, which holds the phone number');
  const feed = await as(techUser, `select j from public.technician_jobs() j`);
  const listed = feed.find((r) => r.j.id === job!.id)?.j;
  ok(listed && listed.client_name === 'Carine M.' && listed.approx_lat === 4.05 && listed.my_proposal === null, 'they see it in their feed, with a first name and a rough area');
  ok(listed && !/699112233|pharmacie|LT 123/.test(JSON.stringify(listed)), 'phone, landmark and number plate are withheld');
  ok((await as(client, `select j from public.technician_jobs() j`)).length === 0, 'clients have no professional feed');

  const propose = (uid: string, price: number) =>
    as(uid, `select public.submit_proposal($1, $2, 'tomorrow', 2, 'Je passe demain matin avec des plaquettes neuves.')`, [job!.id, price]);
  await expectError(client, `select public.submit_proposal($1, 30000, 'today', 2, 'Je me propose moi-même pour ce travail.')`, [job!.id], /ONYX:forbidden/, 'only professionals send proposals');
  await expectError(techUser, `select public.submit_proposal($1, 100, 'today', 2, 'Un prix beaucoup trop bas pour être vrai.')`, [job!.id], /check constraint/, 'prices have a floor');
  await propose(techUser, 30000);
  await propose(tech2User, 28000);
  await propose(techUser, 29000);
  ok((await as(techUser, `select count(*)::int as n, max(price) as price from public.proposals`))[0]!.price === 29000, 'sending again changes the proposal');
  const received = await as(client, `select id, technician_id, price from public.proposals where job_id = $1 order by price`, [job!.id]);
  ok(received.length === 2 && received[0]!.price === 28000, 'the client compares both proposals');
  ok((await as(techUser, `select count(*)::int as n from public.proposals`))[0]!.n === 1, 'professionals see only their own');
  ok((await as(driverB, `select count(*)::int as n from public.proposals`))[0]!.n === 0, 'other clients see none');
  const mine = received.find((p) => p.technician_id === TECH1)!;
  const theirs = received.find((p) => p.technician_id === TECH2)!;
  await as(techUser, `select public.withdraw_proposal($1)`, [mine.id]);
  await propose(techUser, 31000);
  ok((await as(client, `select price, status from public.proposals where id = $1`, [mine.id]))[0]!.price === 31000, 'a withdrawn proposal can be sent again');
  await expectError(driverB, `select public.hire_proposal($1, 31000)`, [mine.id], /ONYX:forbidden/, 'nobody else can hire on this job');
  await as(client, `select public.review_proposal($1, 'shortlisted')`, [mine.id]);
  await expectError(client, `select public.hire_proposal($1, 29000)`, [mine.id], /ONYX:conflict/, 'a price changed at the last moment hires nobody');
  const [hired] = await as(client, `select * from public.hire_proposal($1, 31000)`, [mine.id]);
  ok(hired!.source === 'job' && hired!.status === 'accepted' && hired!.agreed_price === 31000 && hired!.technician_id === TECH1, 'hiring creates the visit at the agreed price');
  ok((await as(tech2User, `select status from public.proposals where id = $1`, [theirs.id]))[0]!.status === 'declined', 'the other proposals are declined');
  await expectError(client, `select public.hire_proposal($1, 28000)`, [theirs.id], /ONYX:conflict/, 'a job is given once');
  const hiredAlert = await targets(hired!.id, 'hired');
  ok(hiredAlert.length === 0 || (hiredAlert[0]!.audience === 'technician' && hiredAlert[0]!.amount === 31000), 'the hire alert goes to the professional with the price');
  ok((await as(null, `select availability from public.technicians where id = $1`, [TECH1]))[0]!.availability !== 'busy', 'planned work does not make them busy');
  await expectError(techUser, `select public.release_service_request($1)`, [hired!.id], /ONYX:forbidden/, 'agreed work cannot be passed on to somebody else');
  for (const step of ['en_route', 'arrived', 'in_progress']) await as(techUser, `select public.advance_service_request($1, $2)`, [hired!.id, step]);
  await as(techUser, `select public.complete_service_request($1, 'cash', 31000)`, [hired!.id]);
  ok((await as(client, `select status from public.service_requests where id = $1`, [hired!.id]))[0]!.status === 'completed', 'it runs to completion without a second quote');

  const [closed] = await postJob(client, { ...jobData, title: 'Refaire la climatisation' });
  await expectError(driverB, `select public.close_job_post($1)`, [closed!.id], /ONYX:forbidden/, 'only its author closes a job');
  await as(client, `select public.close_job_post($1)`, [closed!.id]);
  await expectError(techUser, `select public.submit_proposal($1, 30000, 'today', 2, 'Je peux passer cet après-midi même.')`, [closed!.id], /ONYX:conflict/, 'a closed job takes no more proposals');
  for (let i = 0; i < 5; i++) await postJob(client);
  await expectError(client, `select public.create_job_post($1::jsonb)`, [JSON.stringify(jobData)], /ONYX:limit_reached/, 'five open jobs at most');

  console.log('\nMarketplace: services');
  const tier = { id: 'basic', title: 'Huile et filtre', price: 25000, durationHours: 1, includes: ['Huile 4 L', 'Filtre'] };
  const serviceData = { title: 'Vidange à domicile', description: 'Je viens chez vous avec huile et filtre neufs.', specialty: 'mechanic', tiers: [tier] };
  await expectError(client, `select public.save_service($1::jsonb)`, [JSON.stringify(serviceData)], /ONYX:forbidden/, 'only professionals sell services');
  await expectError(techUser, `select public.save_service($1::jsonb)`, [JSON.stringify({ ...serviceData, tiers: [{ ...tier, price: 10 }] })], /ONYX:validation/, 'package prices are checked');
  await expectError(techUser, `select public.save_service($1::jsonb)`, [JSON.stringify({ ...serviceData, tiers: [{ ...tier, includes: [{}] }] })], /ONYX:validation/, 'package contents must be text');
  const [service] = await as(techUser, `select * from public.save_service($1::jsonb)`, [JSON.stringify(serviceData)]);
  ok((await as(null, `select title from public.services where id = $1`, [service!.id])).length === 1, 'a service is public as soon as it is saved');
  await expectError(tech2User, `select public.save_service($1::jsonb, $2)`, [JSON.stringify(serviceData), service!.id], /ONYX:forbidden/, 'nobody edits another professional’s service');
  await expectError(techUser, `select public.order_service($1, 'basic', $2::jsonb)`, [service!.id, JSON.stringify(visit)], /ONYX:forbidden/, 'professionals cannot order from themselves');
  await expectError(client, `select public.order_service($1, 'premium', $2::jsonb)`, [service!.id, JSON.stringify(visit)], /ONYX:not_found/, 'only packages on sale can be ordered');
  const orderService = async () => (await as(client, `select * from public.order_service($1, 'basic', $2::jsonb)`, [service!.id, JSON.stringify(visit)]))[0]!;
  const order = await orderService();
  ok(order.agreed_price === 25000 && order.status === 'pending' && order.title === 'Vidange à domicile (Huile et filtre)', 'an order carries the package and its price');
  const orderInbox = await as(techUser, `select id, title, agreed_price from public.technician_inbox()`);
  ok(orderInbox.some((r) => r.id === order.id && r.agreed_price === 25000), 'it reaches the professional’s inbox');
  ok(!(await as(tech2User, `select id from public.technician_inbox()`)).some((r) => r.id === order.id), 'and nobody else’s');
  await as(techUser, `select public.decline_service_request($1)`, [order.id]);
  ok((await as(client, `select status from public.service_requests where id = $1`, [order.id]))[0]!.status === 'cancelled', 'a declined order is cancelled, not offered around');
  const order2 = await orderService();
  await as(techUser, `select public.accept_service_request($1)`, [order2.id]);
  for (const step of ['en_route', 'arrived', 'in_progress']) await as(techUser, `select public.advance_service_request($1, $2)`, [order2.id, step]);
  await as(techUser, `select public.complete_service_request($1, 'cash', 25000)`, [order2.id]);
  ok((await as(null, `select orders_count from public.services where id = $1`, [service!.id]))[0]!.orders_count === 1, 'completed orders are counted');
  await as(techUser, `select public.set_service_active($1, false)`, [service!.id]);
  ok((await as(null, `select id from public.services where id = $1`, [service!.id])).length === 0, 'a paused service disappears');
  ok((await as(techUser, `select id from public.services`)).length === 1, 'but stays in its owner’s list');
  await expectError(techUser, `update public.services set orders_count = 999`, [], /permission denied/, 'order counts cannot be edited');

  console.log('\nMarketplace: messages');
  const openChat = async (uid: string, tech: string | null, jobId: string | null = null, requestId: string | null = null) =>
    (await as(uid, `select public.open_conversation($1, $2, $3) as id`, [tech, jobId, requestId]))[0]!.id as string;
  const chat = await openChat(client, TECH1);
  ok((await openChat(client, TECH1)) === chat && (await openChat(techUser, null, null, hired!.id)) === chat, 'one conversation per client and professional');
  await expectError(tech2User, `select public.open_conversation(null, null, $1)`, [hired!.id], /ONYX:forbidden/, 'professionals cannot write to clients they do not work for');
  await as(client, `select public.send_message($1, 'Bonjour, quelle marque de plaquettes ?')`, [chat]);
  const inboxChat = (await as(techUser, `select * from public.my_conversations()`))[0]!;
  ok(inboxChat.unread === 1 && inboxChat.side === 'technician' && inboxChat.client_name === 'Carine M.', 'the professional sees an unread message');
  await as(techUser, `select public.mark_conversation_read($1)`, [chat]);
  ok((await as(techUser, `select unread from public.my_conversations($1)`, [chat]))[0]!.unread === 0, 'reading it clears the count');
  await as(techUser, `select public.send_message($1, 'Bosch, garanties six mois.')`, [chat]);
  ok((await as(client, `select sender from public.messages order by created_at`)).map((m) => m.sender).join() === 'client,technician', 'both sides read the thread');
  ok((await as(tech2User, `select count(*)::int as n from public.messages`))[0]!.n === 0 && (await as(driverB, `select count(*)::int as n from public.conversations`))[0]!.n === 0, 'nobody else can');
  await expectError(driverB, `select public.send_message($1, 'Salut')`, [chat], /ONYX:forbidden/, 'or write in it');
  await expectError(client, `insert into public.messages (conversation_id, sender, body) values ($1, 'technician', 'x')`, [chat], /permission denied/, 'and nobody can write as someone else');
  await expectError(client, `select public.job_listing(j) from public.job_posts j`, [], /permission denied/, 'helper functions are closed');

  await as(client, `select public.delete_my_account()`);
  const gone = await asService(`select (select count(*) from public.job_posts where client_id = $1)::int + (select count(*) from public.conversations where client_id = $1)::int as n`, [client]);
  ok(gone[0]!.n === 0, 'deleting the account removes its jobs and conversations');
  const keptHire = (await asService(`select title, driver_id, agreed_price from public.service_requests where id = $1`, [hired!.id]))[0]!;
  ok(keptHire.title === null && keptHire.driver_id === null && keptHire.agreed_price === 31000, 'finished work stays, without the client’s words');

  console.log('\nONYX team');
  const adminTwo = await createUser('admin2@example.cm', 'Awa Ngo');
  const employee = await createUser('employee@example.cm', 'Paul Etame');
  const setLevel = 'select public.set_team_level($1, $2)';
  const levelOf = async (id: string) => (await asService('select role, team_level from public.profiles where id = $1', [id]))[0]!;
  await expectError(driverB, `select public.make_owner('franck@example.cm')`, [], /permission denied/, 'no account can name itself owner');
  await expectError(adminUser, `select public.make_owner('franck@example.cm')`, [], /permission denied/, 'not even an owner uses that shortcut');
  await expectError(driverB, setLevel, ['franck@example.cm', 'admin'], /ONYX:forbidden/, 'users cannot join the team');
  await expectError(driverB, `update public.profiles set team_level = 'owner' where id = auth.uid()`, [], /permission denied/, 'or write their own level');
  await expectError(driverB, 'select * from public.team_members()', [], /ONYX:forbidden/, 'or see who is in it');
  await expectError(null, 'select * from public.team_members()', [], /permission denied/, 'visitors cannot even ask');
  await expectError(adminUser, setLevel, ['nobody@example.cm', 'admin'], /ONYX:not_found/, 'only existing accounts are added');
  await expectError(adminUser, setLevel, ['employee@example.cm', 'manager'], /ONYX:not_found/, 'an ordinary account is invited, not promoted');

  const invite = async (by: string, email: string, level: string) => (await as(by, 'select public.invite_to_team($1, $2) as code', [email, level]))[0]!.code as string;
  const accept = 'select public.accept_team_invite($1) as level';
  await expectError(driverB, 'select public.invite_to_team($1, $2)', ['franck@example.cm', 'admin'], /ONYX:forbidden/, 'users cannot invite');
  await expectError(adminUser, "select public.invite_owner('x@example.cm')", [], /permission denied/, 'the owner shortcut is closed to apps');
  await expectError(adminUser, 'select public.invite_to_team($1, $2)', ['jeanpaul@example.cm', 'manager'], /ONYX:conflict/, 'a technician cannot verify themself');
  await expectError(adminUser, 'select public.invite_to_team($1, $2)', ['ops@example.cm', 'admin'], /ONYX:email_taken/, 'members are not invited twice');
  const first = await invite(adminUser, ' Admin2@example.cm ', 'admin');
  const code = await invite(adminUser, 'admin2@example.cm', 'admin');
  ok((await as(null, 'select * from public.team_invitation($1)', [first])).length === 0, 'a new link replaces the old one');
  const seen = await as(null, 'select * from public.team_invitation($1)', [code]);
  ok(seen[0]?.email === 'admin2@example.cm' && seen[0]?.level === 'admin' && seen[0]?.invited_by === 'Ops', 'the link says who invites whom');
  ok((await as(null, 'select * from public.team_invitation($1)', ['guess'])).length === 0, 'a wrong code says nothing');
  await expectError(null, 'select * from public.team_invites', [], /permission denied/, 'invitations cannot be listed');
  await expectError(adminUser, 'select * from public.team_invites', [], /permission denied/, 'and codes cannot be read, even by an owner');
  await expectError(driverB, accept, [code], /ONYX:forbidden/, 'someone else with the link gets nothing');
  await expectError(null, accept, [code], /permission denied/, 'an account is needed');
  // Another person had opened the account with a password; the invited person comes with Google.
  const [ownSession] = (await db.query<Row>('insert into auth.sessions (user_id) values ($1), ($1) returning id', [adminTwo])).rows;
  await db.query("update auth.users set encrypted_password = 'old' where id = $1", [adminTwo]);
  await db.exec(`select set_config('request.jwt.claims', '{"amr":[{"method":"oauth"}],"session_id":"${ownSession!.id}"}', false)`);
  ok((await as(adminTwo, accept, [code]))[0]!.level === 'admin', 'the invited person joins');
  await db.exec("select set_config('request.jwt.claims', '', false)");
  const remaining = (await db.query<Row>('select u.encrypted_password, (select count(*)::int from auth.sessions s where s.user_id = u.id) as sessions from auth.users u where u.id = $1', [adminTwo])).rows[0]!;
  ok(remaining.encrypted_password === null && remaining.sessions === 1, 'older passwords and sessions stop working');
  ok((await levelOf(adminTwo)).team_level === 'admin', 'the owner names an admin');
  await expectError(adminTwo, accept, [code], /ONYX:not_found/, 'a link works once');
  await expectError(adminTwo, 'select public.invite_to_team($1, $2)', ['boss@example.cm', 'owner'], /ONYX:forbidden/, 'an admin cannot invite an owner');
  const stale = await invite(adminTwo, 'franck@example.cm', 'manager');
  await db.query("update public.team_invites set expires_at = now() - interval '1 minute' where email = 'franck@example.cm'");
  await expectError(driverB, accept, [stale], /ONYX:not_found/, 'a link expires');
  const cancelled = await invite(adminTwo, 'franck@example.cm', 'manager');
  const [openInvite] = await as(adminTwo, 'select id from public.team_invitations()');
  await as(adminTwo, 'select public.cancel_team_invite($1)', [openInvite!.id]);
  await expectError(driverB, accept, [cancelled], /ONYX:not_found/, 'a cancelled link is dead');
  await as(employee, accept, [await invite(adminTwo, 'employee@example.cm', 'manager')]);
  ok((await levelOf(employee)).team_level === 'manager', 'an admin adds a manager');
  const found = (await as(employee, "select public.admin_search('franck') as r"))[0]!.r;
  ok(found.people.length === 1 && found.people[0].email === 'franck@example.cm', 'the team finds a customer by name');
  ok((await as(employee, "select public.admin_search('99 00 00 00') as r"))[0]!.r.people.length > 0, 'or by phone number');
  await expectError(driverB, "select public.admin_search('ops')", [], /ONYX:forbidden/, 'nobody else can search');
  await as(adminTwo, setLevel, ['employee@example.cm', 'admin']);
  ok((await levelOf(employee)).team_level === 'admin', 'an admin names another admin');
  await expectError(adminTwo, setLevel, ['employee@example.cm', 'manager'], /ONYX:forbidden/, 'but cannot demote an admin');
  await expectError(adminTwo, setLevel, ['admin2@example.cm', 'owner'], /ONYX:forbidden/, 'or become owner');
  await expectError(adminTwo, 'select public.remove_from_team($1)', [adminUser], /ONYX:forbidden/, 'or remove the owner');
  await expectError(adminUser, 'select public.remove_from_team($1)', [adminUser], /ONYX:limit_reached/, 'the last owner cannot leave');
  await as(adminUser, setLevel, ['employee@example.cm', 'manager']);
  await expectError(employee, setLevel, ['franck@example.cm', 'manager'], /ONYX:forbidden/, 'managers cannot add anyone');
  ok((await as(employee, 'select count(*)::int as n from public.payments'))[0]!.n === 0, 'managers read no payment');
  ok((await as(adminTwo, 'select count(*)::int as n from public.payments'))[0]!.n > 0, 'admins do');
  ok((await as(employee, 'select public.admin_metrics() as m'))[0]!.m.revenue === null, 'managers see no revenue');
  ok((await as(adminTwo, 'select public.admin_metrics() as m'))[0]!.m.revenue.gmv30d > 0, 'admins do');
  ok((await as(employee, 'select revenue_30d from public.admin_technician_performance()')).every((r) => r.revenue_30d === null), 'nor what each technician earns');
  await expectError(employee, 'select public.admin_metrics_all()', [], /permission denied/, 'and the full figures are closed');
  await expectError(employee, 'select public.admin_settle_commission($1)', [crypto.randomUUID()], /ONYX:forbidden/, 'managers settle nothing');
  ok((await as(employee, 'select count(*)::int as n from public.admin_technicians()'))[0]!.n > 0, 'managers review technicians');
  ok((await as(adminUser, 'select level from public.team_members()')).map((r) => r.level).join() === 'owner,admin,manager', 'the team is listed by level');
  await as(adminTwo, 'select public.remove_from_team($1)', [employee]);
  const former = await levelOf(employee);
  ok(former.role === 'driver' && former.team_level === null, 'a removed manager is an ordinary user again');
  // Two people can own ONYX together.
  await as(employee, accept, [await invite(adminUser, 'employee@example.cm', 'owner')]);
  ok((await levelOf(adminUser)).team_level === 'owner' && (await levelOf(employee)).team_level === 'owner', 'a second owner joins and the first one stays owner');
  ok((await as(employee, 'select public.admin_metrics() as m'))[0]!.m.revenue.gmv30d > 0, 'with the same rights');
  await as(adminUser, 'select public.remove_from_team($1)', [employee]);
  ok((await levelOf(employee)).team_level === null, 'an owner can remove another owner');
  await expectError(employee, 'select public.admin_metrics()', [], /ONYX:forbidden/, 'without any access left');

  console.log('\nPeople: sign-ups, visits and installs');
  const people = async () => (await as(adminUser, 'select public.admin_metrics() as m'))[0]!.m.people;
  const visit1 = 'select public.record_visit($1)';
  const start = await people();
  const fromPro = await createUser('pro.new@example.cm', 'Blaise Fotso');
  const fromOnyx = await createUser('client.new@example.cm', 'Mireille Ngo');
  await as(fromPro, visit1, ['pro']);
  await as(fromPro, visit1, ['pro']);
  await as(fromPro, visit1, ['driver']);
  await as(fromOnyx, visit1, ['driver']);
  let counts = await people();
  ok(counts.technicians.total === start.technicians.total + 1 && counts.technicians.unfinished === start.technicians.unfinished + 1, 'an account opened on ONYX Pro counts as a technician, with a listing to finish');
  ok(counts.customers.total === start.customers.total + 1, 'an account opened on ONYX counts as a customer');
  ok(counts.active.today === start.active.today + 2 && counts.active.last7d === start.active.last7d + 2, 'someone who comes back the same day, or on both apps, counts once');
  ok(counts.daily.length === 14 && counts.daily[13].technicians === start.daily[13].technicians + 1 && counts.daily[13].customers === start.daily[13].customers + 1, 'sign-ups are counted by day');
  await as(adminUser, visit1, ['driver']);
  ok((await people()).active.today === counts.active.today, 'the team does not count itself');
  await db.query("insert into public.app_visits (user_id, app, day) values ($1, 'pro', current_date - 200)", [fromPro]);
  await as(fromPro, visit1, ['pro']);
  ok((await db.query<Row>('select count(*)::int as n from public.app_visits where user_id = $1 and day < current_date - 91', [fromPro])).rows[0]!.n === 0, 'visits are forgotten after 90 days');
  const ghost = await createUser('ghost@example.cm', 'Ghost');
  await db.query('update auth.users set email_confirmed_at = null where id = $1', [ghost]);
  ok((await people()).customers.total === counts.customers.total, 'a sign-up never confirmed is not counted');
  const phone = crypto.randomUUID();
  await as(null, 'select public.record_install($1, $2)', [phone, 'driver']);
  await as(fromOnyx, 'select public.record_install($1, $2)', [phone, 'driver']);
  await as(null, 'select public.record_install($1, $2)', [phone, 'pro']);
  counts = await people();
  ok(counts.installs.driver === 1 && counts.installs.pro === 1 && counts.installs.last30d === 2, 'a phone counts once for each app it installs');
  await db.query("insert into public.app_installs (device, app) select gen_random_uuid(), 'driver' from generate_series(1, 400)");
  await as(null, 'select public.record_install($1, $2)', [crypto.randomUUID(), 'pro']);
  ok((await people()).installs.pro === 1, 'a flood of fake installs stops counting');
  await expectError(null, visit1, ['driver'], /permission denied/, 'visitors have no visits recorded');
  await expectError(fromOnyx, visit1, ['team'], /ONYX:validation/, 'an unknown app is refused');
  await expectError(fromOnyx, 'select public.admin_people()', [], /permission denied/, 'customers cannot read the counts');
  await expectError(fromOnyx, 'select * from public.app_visits', [], /permission denied/, 'or anybody’s visits');
  await expectError(null, 'select * from public.app_installs', [], /permission denied/, 'or the installs');
  await expectError(fromPro, "update public.profiles set signup_app = 'driver' where id = $1", [fromPro], /permission denied/, 'nobody can change the app they signed up on');
  counts = await people();
  ok(counts.customers.active.today === start.customers.active.today + 1 && counts.technicians.active.today === start.technicians.active.today + 1, 'sign-ins are split between customers and technicians');
  ok(counts.customers.today === start.customers.today + 1 && counts.technicians.today === start.technicians.today + 1, 'and so are the accounts created today');
  ok(counts.latest.length > 1 && counts.latest.some((p: Row) => p.id === fromPro && p.app === 'pro' && p.unfinished) && !counts.latest.some((p: Row) => p.id === adminUser), 'the latest sign-ups are listed, without the team');
  ok(counts.traffic.driver.visitors.last30d === 0 && counts.traffic.pro.views.today === 0, 'no traffic reads as zero');
  const [one, two] = [crypto.randomUUID(), crypto.randomUUID()];
  const view = (app: string, visitor: string | null, source: string, page: string) => asService('select public.record_view($1, $2, $3, $4)', [app, visitor, source, page]);
  // The first visitor was already here 3 and 10 days ago.
  for (const ago of [3, 10, 200]) await db.query("insert into public.site_visitors (app, day, visitor, source) values ('driver', (now() at time zone 'Africa/Douala')::date - $2::int, $1, 'google')", [one, ago]);
  await view('driver', one, 'direct', 'home');
  await view('driver', one, 'direct', 'technicians');
  await view('driver', two, 'facebook', 'home');
  await view('driver', null, 'direct', 'home');
  await view('pro', two, 'direct', 'signUp');
  counts = await people();
  const { driver: site, pro: proSite } = counts.traffic;
  ok(site.visitors.today === 2 && site.views.today === 4 && proSite.visitors.today === 1, 'visitors and the pages they open are counted for each site');
  ok(site.visitors.last7d === 2 && site.visitors.last30d === 2, 'someone who comes back counts once over the week and the month');
  ok(counts.daily[13].visits.driver === 2, 'a browser that keeps nothing adds pages, not visitors');
  ok(counts.sources.find((x: Row) => x.source === 'google').visitors === 1 && counts.sources.find((x: Row) => x.source === 'facebook').visitors === 1, 'sources are counted by visitor');
  ok(counts.pages[0].page === 'home' && counts.pages[0].app === 'driver' && counts.pages[0].views === 3, 'the most opened page comes first');
  ok((await db.query<Row>('select count(*)::int as n from public.site_visitors where day < current_date - 91')).rows[0]!.n === 0, 'visitors are forgotten after 90 days');
  await expectError(fromOnyx, 'select public.admin_traffic()', [], /permission denied/, 'customers cannot read the traffic');
  await expectError(null, 'select * from public.site_visitors', [], /permission denied/, 'nor the visitors');
  await expectError(null, `select public.record_view('driver', '${one}', 'direct', 'home')`, [], /permission denied/, 'only the website’s server can count a visit');
  await expectError(fromOnyx, 'select * from public.site_traffic', [], /permission denied/, 'and only the team sees the traffic');
  await as(fromPro, 'select public.delete_my_account()');
  ok((await db.query<Row>('select count(*)::int as n from public.app_visits where user_id = $1', [fromPro])).rows[0]!.n === 0, 'deleting an account deletes its visits');

  console.log('\nAccount deletion');
  await expectError(null, `select public.delete_my_account()`, [], /permission denied/, 'visitors cannot call it');
  await expectError(adminUser, `select public.delete_my_account()`, [], /ONYX:forbidden/, 'ONYX team accounts are not deleted from the app');
  await expectError(driverB, `select public.delete_my_account(true)`, [], /ONYX:conflict/, 'an open request has to end first');

  const ratingBefore = (await as(null, `select rating_count, rating_avg from public.technicians where id = $1`, [TECH1]))[0]!;
  await as(driverA, `select public.delete_my_account(true)`);
  ok((await db.query<Row>(`select count(*)::int as n from auth.users where id = $1`, [driverA])).rows[0]!.n === 1, 'a dry run deletes nothing');
  await as(driverA, `select public.save_push_subscription($1, $2, $3)`, device(5));
  await as(driverA, `select public.delete_my_account()`);
  ok((await db.query<Row>(`select count(*)::int as n from auth.users where id = $1`, [driverA])).rows[0]!.n === 0, 'the driver’s sign-in account is gone');
  ok((await asService(`select count(*)::int as n from public.profiles where id = $1`, [driverA]))[0]!.n === 0, 'and their profile');
  ok((await asService(`select count(*)::int as n from public.push_subscriptions where endpoint = $1`, [device(5)[0]]))[0]!.n === 0, 'and the phones saved for alerts');
  const kept = (await asService(`select * from public.service_requests where id = $1`, [req!.id]))[0]!;
  ok(
    kept && kept.driver_id === null && kept.contact_phone === null && kept.contact_name === 'Compte supprimé' && JSON.stringify(kept.vehicle) === '{"type":"car"}',
    'a completed job stays, without the driver’s name, phone or vehicle',
  );
  ok(Number(kept.lat) === Math.round(Number(kept.lat) * 100) / 100, 'its position is blurred to about a kilometre');
  const payment = (await asService(`select amount, driver_id from public.payments where request_id = $1`, [req!.id]))[0]!;
  ok(payment.amount === 52000 && payment.driver_id === null, 'its payment stays for the commission accounting');
  const review = (await asService(`select rating, reviewer_name, comment from public.reviews where request_id = $1`, [req!.id]))[0]!;
  ok(review.rating === 4 && review.reviewer_name === '' && review.comment === null, 'the review keeps its rating but loses the name and words');
  const ratingAfter = (await as(null, `select rating_count, rating_avg from public.technicians where id = $1`, [TECH1]))[0]!;
  ok(ratingAfter.rating_count === ratingBefore.rating_count && Number(ratingAfter.rating_avg) === Number(ratingBefore.rating_avg), 'the technician’s rating is unchanged');
  const history = await as(techUser, `select contact_phone from public.service_requests where id = $1`, [req!.id]);
  ok(history.length === 1 && history[0]!.contact_phone === null, 'the technician still sees the job in their history');

  const listingId = (await asService(`select id from public.technicians where user_id = $1`, [newTechUser]))[0]!.id;
  await as(newTechUser, `select public.delete_my_account()`);
  const listing = (await asService(`select * from public.technicians where id = $1`, [listingId]))[0]!;
  ok(
    listing.user_id === null && listing.phone === null && listing.owner_name === 'Compte supprimé' && listing.verification_status === 'suspended',
    'a technician’s listing loses its owner, phone and name and leaves the directory',
  );
  ok((await as(null, `select count(*)::int as n from public.technicians where id = $1`, [listingId]))[0]!.n === 0, 'nobody can find it any more');

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
