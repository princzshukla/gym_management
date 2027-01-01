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
Copy `.env.example` to `.env.local` and fill values (a working dev `.env.local` is already present):

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string |
| `AUTH_SECRET` | HMAC key for session cookies |
| `ENCRYPTION_KEY` | Key material for AES-256-GCM secret encryption |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Super-admin login |
| `APP_URL` | Public URL used in QR codes and payment callbacks |
| `DEMO_MODE` | `true` shows demo PIN hints & prefills admin credentials — turn off in production |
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
| `/api/cron/reminders?secret=…` | Run expiry reminders (schedule every few hours) |
| `/api/webhooks/whatsapp` | Meta webhook (GET verify, POST messages) |
| `/api/webhooks/razorpay/[slug]` | Per-gym Razorpay webhook |

## Going live with WhatsApp & Razorpay

1. **WhatsApp** — create a Meta app with WhatsApp Cloud API, add the callback URL `https://<domain>/api/webhooks/whatsapp`, subscribe to `messages`, set `META_VERIFY_TOKEN` + `META_APP_SECRET`. Each gym pastes its own phone number ID + permanent access token in **Settings → Connections** (or you add them from the admin panel). Reminders sent outside the 24h window need an approved utility template; set `WHATSAPP_REMINDER_TEMPLATE` to its name.
2. **Razorpay** — each gym saves its own Key ID, Key Secret and Webhook Secret in **Settings → Connections**, and registers `https://<domain>/api/webhooks/razorpay/<slug>` for `payment_link.paid` and `payment.captured`. Money settles directly into the gym's account.
3. **Scheduler** — call `/api/cron/reminders` every few hours with `Authorization: Bearer <CRON_SECRET>` (Vercel Cron, Railway cron, or Task Scheduler).

## Security model

- `gym_id` always comes from `requireOwnerGym()` / `requireActiveOwnerGym()` (verified signed cookie + token version) or from Meta's `phone_number_id`. Server actions never read a gym ID from form data.
- All tenant tables and queries filter by `gym_id`; composite uniqueness (`gym_id + phone`) and gym-scoped joins prevent cross-tenant leaks.
- Suspended gyms: login blocked, dashboard replaced by a paused screen, join page paused, cron and bot ignore them.
- Encryption: `encryptSecret` / `decryptSecret` (AES-256-GCM, `v1.iv.tag.data`), masked in UI and never sent to the browser.
- PIN: scrypt with per-gym salt; 5 failures → 5-minute lock; changing PIN bumps `tokenVersion` and signs out other devices.

## Useful scripts

```powershell
bun run typecheck      # tsc --noEmit
bun run lint           # eslint
bun run build          # production build
bun run db:reset       # push schema + reseed demo data
bun run db:status      # local Postgres status
```
