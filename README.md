# FlowBoard — Team Task Manager with SignalR

FlowBoard is a Trello-style team task manager built as a portfolio project:
boards with role-based membership, drag-and-drop lists and cards, a live
progress dashboard, board chat, and real-time updates for everyone viewing
a board — powered by **ASP.NET Core 11 Web API**, **Entity Framework Core**,
**PostgreSQL**, **JWT authentication**, **SignalR WebSockets**, **Angular 21**,
**Bootstrap 5**, and **RxJS**.

> **Live demo:** **https://flowboard-nine-tau.vercel.app**
> (frontend on Vercel Hobby, API + PostgreSQL on Render free tier:
> https://flowboard-api-4mb9.onrender.com — the free API sleeps when
> idle, so the first request after a break can take ~30–60s).
> Demo login: `demo@gmail.com` / `Password123!` (seeded automatically).

## Features

- **Authentication** — JWT registration/login, `/api/auth/me`, hashed passwords.
- **Boards & roles** — create boards, invite members by email, roles
  Owner / Admin / Member / Viewer enforced server-side on every endpoint
  and in the SignalR hub (viewers are read-only).
- **Lists & cards** — drag-and-drop (Angular CDK) with decimal positions,
  descriptions, assignees, labels, due dates with overdue/due-soon chips,
  priorities, checklists, and chat-style comments.
- **Realtime dashboard** (`/dashboard`) — completion donut, per-board
  progress bars, tasks by status/priority, upcoming deadlines, recent
  activity; refreshes live over SignalR.
- **Member progress** — per-member assigned / not-started / in-progress /
  awaiting-approval / approved-done with completion %, overdue, checklist,
  comments/chat and 📎 evidence counts, last activity, board + period
  (7/30 days/all) filters and sorting. Unassigned tasks count toward
  nobody. Clicking a member shows their breakdown and assigned tasks.
- **Task attachments (proof of progress)** — attach screenshots/files to
  each card by drag-and-drop, browse, or paste (Ctrl+V); image gallery +
  lightbox, cover thumbnail and 📎 count on the card, download/delete with
  role checks. Images/PDF/text/CSV/Office/ZIP, max 5 MB and 20 per card,
  type + magic-byte validated, bytes stored in PostgreSQL (host disks are
  ephemeral). Viewers can view/download but not upload.
- **Manager approval workflow** — members submit work for approval
  (button, or by moving a card into a Done list); only the board
  **Owner/Admin can approve or reject** (reject needs a note and sends the
  card back; admins cannot approve their own submissions, the owner can).
  A task counts as **done only once approved** — pending work is shown
  separately everywhere, with a pending-approvals queue on the dashboard
  and board header, activity/chat system notes, and live SignalR updates.
- **Board chat** — persisted messages with bubbles, presence dots, typing
  indicators, unread badges, day grouping, Enter-to-send; viewers can
  read but not post.
- **Activity log** — per-board history in a slide-out panel.
- **Profiles & customize** (`/profile`) — bio, job title, location,
  uploaded avatar photo (cropped/resized in the browser) or coloured
  initials, light/dark/system theme, accent colour, notification
  preferences and password change, with activity stats. Clicking any
  member avatar (board header, chat, comments, dashboard) opens their
  profile card; profiles are only visible to people who share a board,
  and email/preferences stay private. Header account menu on every page.
- **Footer & policy pages** — About (`/about`), Contact (`/contact`),
  Privacy (`/privacy`), Terms (`/terms`), Cookies (`/cookies`), plus a
  proper 404 page.
- **UI/UX** — responsive Bootstrap layout (desktop → mobile), loading /
  empty / error states, toasts, accessible labels and focus states,
  dark theme with per-user accent colour (applied before first paint,
  no flash).

## Tech stack & architecture

| Layer | Technology |
|---|---|
| Frontend | Angular 21 (standalone, lazy routes), Bootstrap 5, RxJS, Angular CDK, `@microsoft/signalr` |
| Backend | ASP.NET Core 11 Web API (single project), EF Core + Npgsql, SignalR, JWT bearer |
| Database | PostgreSQL |

```
Browser (Angular SPA)
  │  REST + JWT            ┌──────────────────────────────┐
  ├───────────────────────▶│ ASP.NET Core API             │
  │  SignalR (WebSocket)   │  Controllers · BoardHub      │
  └───────────────────────▶│  EF Core ──▶ PostgreSQL      │
                           └──────────────────────────────┘
```

REST mutations save to the database first, then broadcast through SignalR
(per-board groups `board-{id}`, plus a personal group per user for
dashboard pings). DTOs are used throughout; entities are never exposed
directly.

## Getting started (local)

Prerequisites: **.NET 11 SDK**, **Node 22**, **PostgreSQL** running locally.

### 1. Configure the backend

`appsettings.json` is git-ignored and does **not** exist in a fresh clone —
create it from the example:

```bash
cp backend/FlowBoard.Api/appsettings.example.json backend/FlowBoard.Api/appsettings.json
```

Then edit it: set your PostgreSQL password and a JWT secret of at least
32 characters. Never commit real secrets.

### 2. Run the backend

```bash
cd backend/FlowBoard.Api
dotnet run
```

API on `http://localhost:5000` (Swagger at `/swagger` in Development,
health probe at `/health`). The database and demo data are created/seeded
on first start.

### 3. Run the frontend

```bash
cd frontend
npm ci
npm start
```

Open `http://localhost:4200` (4201 also works; both are CORS-allowed).
Log in with the demo account above, then open `/dashboard` or `/boards`.

The frontend API address lives in `frontend/src/environments/`:
`environment.ts` (dev, `http://localhost:5000`) and
`environment.prod.ts` (production placeholder — see Deployment).

## Deployment (Vercel + external backend)

**Honest architecture note:** Vercel hosts the Angular frontend only.
ASP.NET Core + PostgreSQL + SignalR WebSockets cannot run on Vercel, so
the backend needs its own host and the database a managed Postgres.
This setup is live: frontend on Vercel, backend + Postgres on Render free tier (see the live demo link at the top).

**Order of operations:**

1. **Database** — create a Postgres instance (e.g. Neon, Supabase, or your
   backend host's add-on). Keep its connection details.
2. **Backend** — deploy `backend/FlowBoard.Api` to a host that runs .NET 11
   or Docker (Render, Railway, Fly.io, Azure App Service…). A root
   `Dockerfile` is provided (`docker build -t flowboard-api .` from the
   repo root; the `dotnet/sdk:11.0` and `dotnet/aspnet:11.0` images exist
   on Microsoft Container Registry). On **Render**, use **New → Blueprint**
   and select this repo: the root `render.yaml` provisions a free Docker
   web service plus a free Postgres database and wires `DATABASE_URL`,
   a generated `Jwt__Secret`, and CORS for `*.vercel.app` automatically.
   (Free tier: the service sleeps when idle, so the first request after a
   break takes ~30–60s, and the free database expires after ~30 days.)
   On other hosts, set these environment variables:

   | Variable | Value |
   |---|---|
   | `ConnectionStrings__DefaultConnection` | `Host=<host>;Port=5432;Database=flowboard;Username=<user>;Password=<pw>;SSL Mode=Require` |
   | _or_ `DATABASE_URL` | `postgres://user:password@host:5432/flowboard` (converted automatically) |
   | `Jwt__Secret` | long random string, **≥ 32 characters** |
   | `CORS_ALLOWED_ORIGINS` | `https://YOUR-APP.vercel.app,https://*.vercel.app` (second entry covers Vercel preview URLs) |
   | `ASPNETCORE_ENVIRONMENT` | `Production` |
   | `PORT` | usually injected by the host; honoured automatically |

   Verify `https://<backend-host>/health` returns `{"status":"ok",…}`.
3. **Frontend config** — set `apiBaseUrl` in
   `frontend/src/environments/environment.prod.ts` to the backend URL
   (e.g. `https://flowboard-api.onrender.com`, no trailing slash) and
   commit. Vercel env vars are not injected into Angular bundles, so this
   public URL is compiled in at build time.
4. **Vercel** — import this repo, set **Root Directory** to `frontend`.
   `frontend/vercel.json` already defines the Angular build
   (`npm run build`), output (`dist/frontend/browser`), SPA rewrites for
   deep links, and cache/security headers.
5. **Smoke-test** — open the Vercel URL, log in with the demo account,
   move a card, and confirm the dashboard updates live (proves REST +
   CORS + SignalR `wss://` all work end-to-end).

Notes: the demo and Sarah admin accounts are seeded on any fresh database
with the public demo password — fine for a portfolio demo, change or
remove them for anything real. Schema is created with `EnsureCreated`
(no EF migrations yet); tables/columns added after first launch are
created with idempotent `CREATE TABLE IF NOT EXISTS` /
`ADD COLUMN IF NOT EXISTS` statements at startup, so deployed databases
upgrade themselves. JWTs are stored in `localStorage`.

## Project layout

```
backend/FlowBoard.Api/   API: Controllers, Hubs, Services, Data, DTOs, Models
frontend/src/app/        Angular: core (services/guards), features, shared
frontend/src/environments/  dev/prod API base URLs
docs/                    design notes and the UI audit report
Dockerfile               backend container (build from repo root)
```

## License

Portfolio/demo project by [ridwanmahir](https://github.com/ridwanmahir).
Code is shared for portfolio review; no license is granted for reuse of
the demo data.
