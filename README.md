# AISE360 ERP — Executive Hub

Internal operations tool for AISE360 PVT LTD: projects, tasks, daily work, clients,
finance, invoicing, banking, leads, campaigns and follow-ups — one passwordless app.

## Stack

- **Frontend:** React 18 + TypeScript + Vite + Tailwind CSS
- **Database & Auth:** Supabase (PostgreSQL + Row Level Security + Edge Functions)
- **Hosting:** Netlify (auto-deploy from `main`)
- **Charts:** Recharts
- **Drag & Drop:** dnd-kit
- **Mobile:** Capacitor 8 Android wrapper (same backend, APK built by GitHub Actions)

## Modules

| Module | Description |
|---|---|
| Dashboard | Live overview — team presence, active projects, revenue, net profit, expiring work |
| Projects | Create/edit projects with budget, upfront, deadline, progress |
| Tasks | Task management with assignee, priority, status |
| Kanban | Drag & drop board (TODO → IN PROGRESS → TESTING → DONE) |
| Daily Log | Each member logs what they worked on today with hours |
| Clients | Client directory with contact info and GST |
| Credentials | Encrypted client credential vault with reveal audit trail |
| Finance | Full P&L per project — budget, received, expenses, net profit |
| Performance | Service-level revenue, cost, profit and monthly trends |
| Bank Statement | Statement import and bank-vs-books reconciliation |
| Expenses | Company expenses by category (domain, mailbox, salary, …) |
| Invoices | Create invoices, mark paid, track overdue |
| Follow-Ups | Maintenance / renewal reminders with expiry tracking and auto mail |
| Networking | Leads and BNI contacts pipeline |
| Campaigns | Branded bulk email campaigns with failed-send retry queue |
| Team | Members — activity heatmap, hours this week, online presence |
| Ideas | Shared idea vault with images |

## Sign in

**Email only.** No password, no OTP, no magic-link email to click. An email that
an admin has already added signs straight in; anything else is told to ask the
admin. See [AUTH.md](./AUTH.md) for the flow, deployment and security notes.

## Setup

### 1. Environment

```bash
cp .env.example .env
```

```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon key>
# Optional: overrides the built-in client credential vault key
# VITE_VAULT_SECRET=<long random string>
```

### 2. Database

Run `supabase-schema.sql` in the Supabase SQL editor, then the migration files in
`supabase-*.sql` that you need (roles/RLS, finance, campaigns, etc.). The schema is
currently tracked as flat SQL snapshots rather than `supabase/migrations`.

### 3. Edge functions

```bash
npx supabase functions deploy email-login --project-ref <ref> --no-verify-jwt
```

Mail functions (`send-campaign`, `send-followup`, `send-reminders`,
`send-client-notice`) need `RESEND_API_KEY` set as a function secret.

### 4. Run

```bash
npm install
npm run dev
```

### 5. Deploy

Netlify builds `npm run build` into `dist`. Set `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` in the Netlify dashboard. Pushing to `main` also triggers
the Android debug APK workflow.

## First login

1. An admin adds the member's email to `public.profiles` (see AUTH.md).
2. Member opens the app, types that email, and is in.
3. They start on the Dashboard and can log their first daily entry.

## Product notes

- Roles: `founder` / `admin` / `employee`. Employees never see the financial
  modules — enforced in the UI **and** by RLS.
- Pages are lazy loaded and vendor bundles are split, so first paint stays small.
- Animations respect `prefers-reduced-motion`.
