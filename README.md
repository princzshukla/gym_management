# GymFlow — Multi-Tenant Gym Management SaaS

One codebase, one deployment, many gyms. Each gym is a single row in `gyms` with a unique
slug; every tenant-owned table carries `gym_id`, and every server query derives the gym from
the verified session cookie (or Meta's `phone_number_id` for WhatsApp) — never from client input.

## Features

- **Branded join page** — `/join/<slug>`: gym colours, plans, self-registration with auto expiry calculation.
- **Owner PIN login** — `/login/<slug>`: touch-friendly PIN pad, scrypt-hashed PIN, lockout after 5 wrong tries, signed httpOnly session cookie.
- **Owner dashboard** — `/dashboard`: overview stats, 6-month revenue chart, needs-attention list, member management (search, add, edit, delete, CSV export), renewals, payments, reminders, bot activity, settings.
- **Plans & branding** — per-gym plans, brand colour (live preview), tagline, address, UPI ID, reminder lead days.
- **WhatsApp bot** — owner texts `paid <name or last 4 digits>`, `report`, or `help` from their verified number. Routed by Meta `phone_number_id`, signature-verified when `META_APP_SECRET` is set.
- **Reminders** — automatic expiry reminders with dedupe per member + expiry date; simulated when WhatsApp is not connected.
- **Payments** — record cash/UPI/Razorpay at the desk, or send a per-gym Razorpay payment link; webhook marks it paid and extends membership idempotently. Falls back to a local demo checkout when no keys are configured.
- **QR standee** — `/standee/<slug>`: printable branded poster with QR code.
- **Super admin** — `/admin`: platform stats (MRR, active members), add/edit gym, suspend/activate, audit trail. New gyms get starter plans automatically.
- **Secret storage** — per-gym Meta tokens and Razorpay secrets encrypted at rest with AES-256-GCM.

## Stack

Next.js 16 (App Router, Cache Components) · React 19 · TypeScript · Tailwind CSS v4 · Radix UI primitives ·
PostgreSQL 17 · Drizzle ORM · Zod · Recharts · Sonner · qrcode · lucide-react.

## Getting started

### 1. Database
Local Postgres cluster lives in `.data/pgdata` (port **5433**, trust auth, ignored by git).

```powershell
bun run db:start        # starts the local cluster (one-time initdb documented below)
bun run db:push         # sync Drizzle schema
bun run db:seed         # reset + seed 3 demo gyms
```

One-time init (only if `.data/pgdata` is missing):
```powershell
New-Item -ItemType Directory -Force .data | Out-Null
& 'C:\Program Files\PostgreSQL\17\bin\initdb.exe' -D .data\pgdata -U postgres -A trust -E UTF8 --no-locale
# add: port = 5433  and  listen_addresses = 'localhost'  to .data\pgdata\postgresql.conf
bun run db:start
& 'C:\Program Files\PostgreSQL\17\bin\createdb.exe' -h 127.0.0.1 -p 5433 -U postgres gymdb
```

### 2. Environment
Copy `.env.example` to `.env` and fill values (a working dev `.env` is already present):

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string |
| `AUTH_SECRET` | HMAC key for session cookies |
| `ENCRYPTION_KEY` | Key material for AES-256-GCM secret encryption |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Super-admin login |
| `APP_URL` | Public URL used in QR codes and payment callbacks |
| `DEMO_MODE` | Local dev only: shows demo PIN hints and prefills admin credentials (never active in production) |
| `SHOW_DEMO_PINS` | Explicitly shows demo PIN hints on demo gym login pages (safe for public demo gyms) |
| `ADMIN_DEMO_MODE` | Local dev only: explicit admin credential prefill flag (never active in production) |
| `CRON_SECRET` | Bearer/query secret for `/api/cron/reminders` |
| `META_APP_SECRET`, `META_VERIFY_TOKEN`, `WHATSAPP_MODE` | WhatsApp webhook signature check, verification token, `simulate` to force simulation |
| `WHATSAPP_REMINDER_TEMPLATE` | Optional approved utility template name used for live reminders |
| `RAZORPAY_MODE` | `simulate` to force demo checkout |

### 3. Run
```powershell
bun run dev            # http://localhost:3000
```

## Demo logins

| Workspace | URL | PIN |
|---|---|---|
| Iron Pulse Fitness | `/login/iron-pulse` | `1234` |
| Flex Zone Gym | `/login/flex-zone` | `5678` |
| Core Fit Studio | `/login/core-fit` | `9012` |
| Super admin | `/admin/login` | `admin@gymflow.local` / `admin123` |

## Routes

| Route | Description |
|---|---|
| `/` | Marketing landing + live demo links |
| `/join/[slug]` | Branded member registration |
| `/login`, `/login/[slug]` | Gym finder + PIN pad |
| `/standee/[slug]` | Printable QR poster |
| `/pay/simulate/[paymentId]`, `/pay/return` | Demo checkout + payment status |
| `/dashboard/*` | Owner workspace (overview, members, payments, reminders, bot, settings) |
| `/admin`, `/admin/login` | Super-admin control room |
| `/api/health` | Health check |
| `/api/cron/reminders` | Run expiry reminders (daily at 03:00 UTC on Vercel; Bearer-token protected) |
| `/api/webhooks/whatsapp` | Meta webhook (GET verify, POST messages) |
| `/api/webhooks/razorpay/[slug]` | Per-gym Razorpay webhook |

## Going live with WhatsApp & Razorpay

1. **WhatsApp** — create a Meta app with WhatsApp Cloud API, add the callback URL `https://<domain>/api/webhooks/whatsapp`, subscribe to `messages`, set `META_VERIFY_TOKEN` + `META_APP_SECRET`. Each gym pastes its own phone number ID + permanent access token in **Settings → Connections** (or you add them from the admin panel). Reminders sent outside the 24h window need an approved utility template; set `WHATSAPP_REMINDER_TEMPLATE` to its name.
2. **Razorpay** — each gym saves its own Key ID, Key Secret and Webhook Secret in **Settings → Connections**, and registers `https://<domain>/api/webhooks/razorpay/<slug>` for `payment_link.paid` and `payment.captured`. Money settles directly into the gym's account.
3. **Scheduler** — Vercel calls `/api/cron/reminders` daily at 03:00 UTC with `Authorization: Bearer <CRON_SECRET>`. Other schedulers should use the same Bearer header; query-string secrets are not accepted.

## Security model

- `gym_id` always comes from `requireOwnerGym()` / `requireActiveOwnerGym()` (verified signed cookie + token version) or from Meta's `phone_number_id`. Server actions never read a gym ID from form data.
- All tenant tables and queries filter by `gym_id`; composite uniqueness (`gym_id + phone`) and gym-scoped joins prevent cross-tenant leaks.
- Suspended gyms: login blocked, dashboard replaced by a paused screen, join page paused, cron and bot ignore them.
- Encryption: `encryptSecret` / `decryptSecret` (AES-256-GCM, `v1.iv.tag.data`), masked in UI and never sent to the browser.
- PIN: scrypt with per-gym salt; 5 failures → 5-minute lock; changing PIN bumps `tokenVersion` and signs out other devices.
- Demo checkout can complete only payments created in simulation mode; live Razorpay payments require a signed webhook or an owner marking them paid.

## Useful scripts

```powershell
bun run typecheck      # Next route type generation + tsc --noEmit
bun run test:unit      # fast unit tests; no database required
bun run lint           # eslint
bun run build          # production build
bun run test:e2e       # Playwright smoke tests (loopback test DB, simulation modes, server + BASE_URL)
bun run db:generate    # generate a new Drizzle migration from schema changes
bun run db:migrate     # apply committed migrations (production-safe)
bun run db:seed:demo   # safe, non-destructive demo gym seed (production/CI)
bun run db:seed        # destructive local reset seed (refuses non-local DBs)
bun run db:reset       # push schema + destructive local seed
bun run db:status      # local Postgres status
```

## Production deployment

Production runs on **Vercel** (the repo can also be deployed as a Render web service):

- `vercel.json` sets the build command to `bun run vercel-build` and adds a daily cron for
  `/api/cron/reminders`. On Vercel production builds, pending Drizzle migrations run before
  `next build`; preview builds skip migrations.
- Required production env vars are in `.env.example`. Set `NODE_ENV=production` is automatic;
  keep `DEMO_MODE=false` and `ADMIN_DEMO_MODE=false`, and set `SHOW_DEMO_PINS=true` if the
  public demo gyms are seeded.
- Database changes flow through committed files in `drizzle/`: run `bun run db:generate`
  locally, review the SQL, commit it, then deploy.
- First-time production setup only:
  ```powershell
  bun run db:migrate
  bun run db:seed:demo
  ```
- CI (`.github/workflows/ci.yml`) runs typecheck, unit tests, lint, migrations, demo seed, build and
  Playwright smoke tests against a disposable Postgres service on every PR and push to `main`.

See [`docs/runbook.md`](docs/runbook.md) for deployment, rollback, cron, webhook rotation,
backup and incident procedures.
