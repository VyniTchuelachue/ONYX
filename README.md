# ONYX

The marketplace for car repair in Douala and on Cameroon's intercity roads. Drivers search
verified mechanics, auto electricians, tyre repairers and tow trucks, post a job and compare
proposals, or order a fixed-price service. They pay the professional once the work is done.
In an emergency they send a breakdown request in a minute, and the safety guide works offline.

## Structure

```
apps/web/          Next.js 16 (App Router, TypeScript, Tailwind CSS v4) — web app + /api/v1
packages/core/     Shared by web and the future React Native app:
                   types, zod schemas, FR/EN dictionaries, request lifecycle, geo,
                   offline triage guide, and the backend contract with two adapters
                   (Supabase for production, an on-device demo backend)
supabase/          SQL migrations (schema, business rules as RPC functions, RLS,
                   Realtime, Storage) + generated seed data
scripts/           seed generator, database test suite (embedded Postgres), icon generator
```

All business rules live in Postgres functions guarded by row-level security, so any
client (web today, React Native tomorrow) gets the same guarantees by calling Supabase
directly. The only server route is the AI assistant (`POST /api/v1/assistant`), which
accepts a Supabase bearer token so mobile can use it unchanged.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

With no environment variables the app runs in **demo mode** (fictional data stored in the
browser; seeded technicians accept and progress requests on their own). To use Supabase,
copy `apps/web/.env.example` to `apps/web/.env.local` and fill it in.

### Supabase setup

1. Create a project, then apply `supabase/migrations/*.sql` in order (SQL editor, or
   `npx supabase link` + `npx supabase db push`).
2. Optional development data: run `supabase/seed.sql` (regenerate with `npm run db:seed`).
3. Invite yourself as owner in the SQL editor: `select public.invite_owner('you@example.com');`
   then open the link it returns (see The ONYX team).
4. Sign-up confirmations and password resets are emailed by Supabase Auth:
   - Authentication → URL Configuration: set the Site URL to your production address (on
     Vercel, the one under Settings → Domains, e.g. `https://onyx-xxxx.vercel.app`) and add
     `https://your-domain/**` to the Redirect URLs. Use only that address: the project's
     other `*.vercel.app` addresses (with your team name or a commit in them) ask visitors to
     log in to Vercel. The app sends links to `NEXT_PUBLIC_SITE_URL`, or on Vercel to the
     production domain automatically.
   - Authentication → SMTP: connect your own sender. Live, it is Resend (Resend → Settings →
     Integrations → Supabase), sending as `support@onyxrepair.online`. Supabase's built-in
     sender is for testing only: a few emails per hour, and only to your team's addresses.
   - Sign-up confirmation by 6-digit code: keep "Confirm email" on (Authentication → Sign
     In / Providers → Email), then in Authentication → Emails → Confirm signup paste the
     subject and body from `supabase/templates/confirm-signup.html`. Do the same for
     Reset password with `reset-password.html`, and set the email OTP length to 6. After signing up, the
     app asks for the code and signs the person in. Turning "Confirm email" off instead
     signs people in straight away, without checking the address.
5. Continue with Google:
   - Google Cloud Console → APIs & Services → OAuth consent screen: app name ONYX, support
     email, then publish the app.
   - Credentials → Create credentials → OAuth client ID → Web application. Under
     Authorized redirect URIs, paste the Callback URL shown in Supabase → Authentication →
     Sign In / Providers → Google (`https://<project>.supabase.co/auth/v1/callback`).
   - Back in Supabase, enable Google and paste the Client ID and Client Secret.
   - Google's account chooser says "continue to <project>.supabase.co" unless you add a
     custom domain to Supabase (paid add-on).

### Checks

```bash
npm test           # core unit tests: rules, triage, i18n parity, alerts, accounts, demo job flow, marketplace
npm run db:test    # 188 checks: migrations + RLS + job lifecycle + marketplace + alerts + account deletion in embedded Postgres
npm run typecheck
```

## AI assistant

`ANTHROPIC_API_KEY` enables Claude (`claude-opus-5-5` by default, effort `low`, structured
output, prompt caching, server-side refusal fallback). Set `ANTHROPIC_MODEL=claude-haiku-5-5`
for roughly 40× lower cost per message. Without a key, or offline, the built-in FR/EN
safety guide answers instead.

## Two apps, one website

- **ONYX** for drivers, on the main address (`NEXT_PUBLIC_SITE_URL`).
- **ONYX Pro** for technicians, on its own address (`NEXT_PUBLIC_PRO_URL`, e.g.
  `https://pro.your-domain`), added as a second domain of the same Vercel project.

Browsers only install two separate apps from two addresses. Both are the same build:
`apps/web/src/proxy.ts` decides which pages each address serves, `src/server/manifest.ts`
describes each app to phones, and `src/lib/apps.tsx` picks the app to suggest (technicians are
always offered ONYX Pro). Signing in is separate on each address. Add both addresses, followed
by `/**`, to Supabase → Authentication → URL Configuration → Redirect URLs. The address must
start with `pro.`: the service worker relies on it.

To see both locally: `NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_PRO_URL=http://pro.localhost:3000 npm run dev`.

## The ONYX team

| Level | Can do |
|---|---|
| Owner | Everything, including naming other owners |
| Administrator | The whole platform, money included; adds administrators and managers, removes managers |
| Manager | For employees: technicians, requests, reviews. No amounts, no team |

- Entry is by invitation only: a private link (`/invitation?code=…`) tied to one email address,
  valid 7 days, usable once. The first owner gets theirs from the Supabase SQL editor with
  `invite_owner()`; the others are created on the Team page. Only a fingerprint of the code is
  stored, so a link is shown once (`supabase/migrations/20261231100000_team_invites.sql`).
- The space is at `/equipe` on the main address. There is no link to it and no separate sign-in
  page: members sign in like everyone else and are taken there. For anyone else the address
  answers "page not found" (`src/server/team-pass.ts`). What really protects the data is the
  database: see `supabase/migrations/20261231090000_team.sql`.

## Phone alerts

Technicians get each new request near them, and drivers each step of their job (accepted,
on the way, arrived, quote, done), even with ONYX closed. A professional is also alerted when a
client hires them. New proposals and messages show inside ONYX only, without a phone alert. They turn alerts on from the
dashboard, their profile, or the tracking page. How it works: the database logs every step
of a job; a trigger asks `POST /api/v1/push/dispatch` to send alerts; that route asks the
database who should hear about it (`push_targets()`, same rules as the technician inbox),
words each alert in the person's language and sends it with Web Push. Free: no SMS, no
third-party service.

To switch it on:

1. Create keys: `npx web-push generate-vapid-keys`, then set `NEXT_PUBLIC_VAPID_PUBLIC_KEY`,
   `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `PUSH_HOOK_SECRET` and `SUPABASE_SECRET_KEY`
   (see `apps/web/.env.example`).
2. Tell the database where to send, in the Supabase SQL editor:
   ```sql
   select vault.create_secret('https://your-domain/api/v1/push/dispatch', 'onyx_push_hook_url');
   select vault.create_secret('<same value as PUSH_HOOK_SECRET>', 'onyx_push_hook_secret');
   ```
   The migration enables `pg_net`; if your project refuses, enable it under Database → Extensions.
3. Deploy, then check `/api/v1/health` reports `"alerts": "on"`.

Alerts need the production build (they arrive through the service worker). Android and
desktop browsers support them; on iPhone (iOS 16.4+) people must first add ONYX to the
Home Screen. In demo mode there is no server, so the page shows alerts itself while it
stays open in the background.

## Screens

| Area | Routes |
|---|---|
| Everyone | `/` landing (dashboard once signed in), `/how-it-works`, `/app` install page, `/technicians` list + map, `/technicians/[id]`, `/services` fixed-price services, `/services/[id]`, `/assistant` (text or voice), `/offline` |
| Client | `/jobs` + `/jobs/new` + `/jobs/[id]` (proposals, shortlist, hire), `/services/[id]/order`, `/request/new` urgent breakdown, `/requests` + `/requests/[id]` live tracking, quotes, payment and review, `/messages`, `/profile` |
| Technician | `/pro` urgent inbox + job feed, `/pro/work/[id]` (send a proposal), `/pro/proposals`, `/pro/services`, `/pro/messages`, `/pro/jobs` + `/pro/jobs/[id]` (status, diagnosis, quote, completion), `/pro/onboarding`, `/pro/profile` (listing + verification documents) |
| ONYX team | `/equipe` overview, `/equipe/technicians` verification, `/equipe/requests`, `/equipe/payments` (commissions), `/equipe/quality` (ratings, performance), `/equipe/team` (who has access) |
| Account | `/auth/sign-in`, `/auth/sign-up`, `/auth/forgot-password`, `/auth/reset-password`, `/account/delete`, `/privacy`, `/demo` role picker |

The service worker (`public/sw.js`) only registers in production builds (`npm run build`
then `npm start`).

## Try it on a phone

- Same Wi-Fi: run `npm run dev`, then open `http://<your-computer's-IP>:3000` on the phone.
  GPS and voice need HTTPS outside localhost, so on the phone pick your neighbourhood instead.
- Deployed (e.g. Vercel, root directory `apps/web`): open the URL and use the browser's
  "Add to Home screen" to install ONYX like an app, with offline support. The site offers this
  itself: a bar at the top (back 4 days after being closed), a suggestion after a hire, an order
  or a finished job (every 3 days at most), and the `/app` page. The logic is in
  `apps/web/src/lib/install.ts`.

## Brand and pictures

- Logo: `apps/web/src/components/brand.tsx`, drawn with curves, so sharp at any size. After
  changing it, run `npm run icons`. ONYX has a green icon, ONYX Pro a black one. 4096 px
  originals for app stores and print are in `brand/`.
- Colours and type: `apps/web/src/app/globals.css`.
- Photos in `apps/web/public/photos` and the demo portraits in `apps/web/public/people` are
  AI-generated: the portraits belong to the fictional demo technicians only.

## Before launch

- Supabase project with the migrations applied (above), and email templates in French.
- A keyed map tile provider (see `.env.example`): OpenStreetMap's own tiles are for light use.
- `ANTHROPIC_API_KEY`, with the model chosen for your budget (see AI assistant).
- Phone alerts keys and database secrets (see Phone alerts).
- App stores: set `NEXT_PUBLIC_SUPPORT_EMAIL`, then give Google Play and Apple
  `https://your-domain/privacy` (privacy policy) and `https://your-domain/account/delete`
  (account deletion). Add your company's legal name to the privacy policy once registered
  (`apps/web/src/components/legal/privacy-policy.tsx`), and have it reviewed. If you change
  map provider or add a service, update that page too.
- Not built yet: SMS alerts, mobile-money payment (payments are recorded, not processed),
  the React Native app (it can reuse `packages/core` and the same backend).
