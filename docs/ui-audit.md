# FlowBoard UI audit — 28 December 2026

Scope: every surface (login, register, dashboard, boards, board detail,
card modal, create-board modal, invite, activity, chat panel, list/card
add forms, dropdowns, toasts, footer, /privacy /terms /cookies /about
/contact, 404, empty states, viewer view) checked by static code audit
plus headless-Chrome screenshots and DOM overflow/console checks at
1920×1080, 1366×768, 768×1024 and 390×844 (44 surface/viewport
combinations, plus modal/offcanvas interactions at each size).

Result after fixes: **zero horizontal overflow, zero console
errors/warnings on all 44 combinations.**

## Findings fixed

| Area | Issue found | Fix |
|---|---|---|
| Board/auth layout | `100vh` shells + footer forced a second page scroll; mobile board canvas compressed by footer | Board shell `100dvh` (footer below the fold), auth shell flexes |
| Board header | Inner groups didn't wrap; many members clipped Log out/Activity off-screen | Groups wrap, avatars capped at 5 + "+N", title truncates |
| Card rows | Labels/chips/assignees overflowed the 300px column | Wrap, assignees capped 3 + "+N", label chips truncate |
| Card comments | Stale comments from previous card, no loading/error state | Clear + loading spinner + error with Retry |
| Card modal | Could fail to open (Bootstrap show before `*ngIf` rendered); no `aria-labelledby`; header scrolled away; stacked sidebar kept stray border | Deferred show, labelled, scrollable dialog, responsive sidebar border, assignee list capped/scrollable, "Move card to list" keyboard alternative |
| Save model | Mixed autosave/manual + toast over modal on every field | Consistent autosave (incl. description on blur) with inline "Saved ✓" |
| Toasts | Above modal/offcanvas, covered chat composer and modal buttons, long text overflow, error announced politely | Bottom-left, below modal layer, wraps, `role=alert` for errors, pause on hover/focus |
| Bootstrap JS | Lazy load race: modal/chat/activity/dropdown buttons dead until chunk arrived, permanently dead on failure | Buttons disabled until ready, load failure surfaced, card open awaits load |
| Chat/activity panels | Backdrop froze the board; members strip unbounded; activity had no loading/error state; mobile autofocus popped keyboard; "↓ Latest" covered last message | No-backdrop + scroll, capped members strip, in-panel states, fine-pointer-only autofocus, reserved bottom padding |
| Board states | Background refresh failure stacked error banner over board; no connection indicator; zero-list board was a blank gradient | Keep board + toast, Live/Reconnecting badge, empty-board panel (editor/viewer wording) |
| Headers | Long signed-in name wrapped/pushed Log out; mobile nav wrapped awkwardly | Name truncates with tooltip, nav wraps cleanly |
| Boards page | Action buttons squeezed at 390px; tiles ragged heights, long text overflow, low-contrast gradient end | Wrap, equal-height tiles with line clamp, opaque dark gradient stop, colour swatches named (Indigo/Blue/…) not hex, Enter creates board |
| Dashboard | Orphan stat card + full-width donut at tablet/mobile; bars scaled to max with no %; donut denominator unstated; long names crushed chips | `col-md-4` grid, visible count + % on bars, "x of y tasks" under donut, `min-w-0` middles, non-shrinking chips |
| Dates/priority | Due chip had no year and colour-only urgency; priority chip could shrink | Year when not current year, "Overdue ·"/"Due soon ·" text, non-shrinking chip |
| Routing | Unknown URLs silently redirected to /boards; no scroll restoration | Real 404 page, scroll restoration enabled |
| Keyboard/a11y | Space didn't open cards; focus outline low-visibility on dark headers; avatar/disabled-button contrast; footer links ignored auth state; info active link colour-only | Space opens, double focus ring, darker avatar/disabled colours, auth-aware footer, `aria-current` |
| Forms | Enter did nothing in create-board/invite; server-down errors assumed localhost:5000 | Enter submits; generic server-unreachable wording |
| Misc | Inter font referenced but never loaded; no `<noscript>`; 10px activity timestamps; "Activity log" vs "Board activity" naming | System font stack, noscript message, 12px, aligned naming |

## Deployment preparation (no deploy performed)

- Frontend API/SignalR base URL moved to `src/environments/`
  (dev `http://localhost:5000`, prod placeholder to replace with the
  backend host URL). Production bundle verified free of localhost.
- `frontend/vercel.json`: Angular build, `dist/frontend/browser` output,
  SPA rewrites, immutable cache for hashed assets, security headers.
  Static serving + deep-link fallback verified locally.
- Backend: config-driven CORS (incl. `https://*.vercel.app` previews),
  `PORT` binding, forwarded headers, `/health` with DB check,
  `DATABASE_URL` conversion, JWT secret ≥32 chars enforced, connection
  retry, `appsettings.example.json`, root `Dockerfile` + `.dockerignore`.
- `.gitignore` hardened (`appsettings.*.json`, `.env.*`, `.vercel/`, keys);
  secret scan clean (only the intentional public demo password).
- README rewritten: features, architecture, local setup from a fresh
  clone, and the full Vercel + external-backend deployment order.

## Remaining risks / decisions before publishing

1. **Backend host choice** (Render/Railway/Fly/Azure) and Postgres
   (Neon/Supabase/host add-on) — accounts and any cost are Rid's call.
2. **.NET 11 availability** on the chosen host/Docker registry must be
   confirmed; many PaaS buildpacks lag. Retargeting is the fallback.
3. Demo + Sarah admin accounts seed on any fresh DB with the public
   password — intended for a portfolio demo, not for real data.
4. No EF migrations yet (`EnsureCreated` + idempotent raw SQL); schema
   changes on a deployed DB are manual.
5. JWT in `localStorage`; no refresh-token rotation.
6. `environment.prod.ts` placeholder must be replaced with the real
   backend URL before the Vercel build, and the Vercel origin added to
   backend `CORS_ALLOWED_ORIGINS`.
