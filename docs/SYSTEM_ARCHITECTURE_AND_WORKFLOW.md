# Seatsense — System Architecture and Workflow

How the KMUTT seat-booking system is built, how a request moves through it, and where every rule lives.
Every path, endpoint, table and library named here exists in the current code. When the code changes, this file should change with it.

| | |
|---|---|
| **What it is** | A web app for KMUTT students to find and book library seats, co-working spots and meeting rooms by the hour, check in with QR, take a Break and check out. Staff watch the floor live; admins manage spaces and policy. |
| **Users** | `student` (default) · `staff` (floor monitor, patrol, analytics, group check-in) · `admin` (everything, plus spaces, staff access and policies) |
| **Stack** | React 19 + Vite 8 + Tailwind CSS v4 · Express 5 on Node ≥ 20.12 · PostgreSQL (Neon in production, PGlite locally) · Vercel |
| **Related docs** | [SETUP.md](SETUP.md) (install and deploy) · [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md) (product flows and role matrix) · [DESIGN_ARCHITECTURE.md](DESIGN_ARCHITECTURE.md) (UI tokens and components) |

## Contents

1. [System overview](#1-system-overview)
2. [Annotated file map](#2-annotated-file-map)
3. [Stack, tools and external APIs](#3-stack-tools-and-external-apis)
4. [Backend internals](#4-backend-internals)
5. [Data model and REST API](#5-data-model-and-rest-api)
6. [Quality gates](#6-quality-gates)

---

## 1. System overview

One repository holds both halves:

- **`client/`**: a React single-page app. Vite builds it into the root `public/`.
- **`src/`**: an Express API, never sent to the browser.

In production, Vercel serves `public/` from its CDN. `vercel.json` rewrites every `/api/*` request to one serverless function, `api/index.js`, which only re-exports the Express app from `src/index.js`. Locally, `npm start` runs the same Express app, and it also serves `public/`.

```mermaid
flowchart LR
  subgraph Browser["Browser (phone / laptop / staff tablet)"]
    SPA["React 19 SPA<br/>Vite build · Tailwind v4<br/>react-router-dom 7"]
    BAPI["Browser APIs<br/>Geolocation · getUserMedia<br/>BarcodeDetector · localStorage"]
    SPA --- BAPI
  end

  subgraph Vercel["Vercel"]
    CDN["CDN<br/>public/ (index.html, assets)"]
    FN["Serverless function<br/>api/index.js"]
    EX["Express 5 app (src/index.js)<br/>cookie-session · ensureSchema · sweepStatuses<br/>routes: auth · otp · spaces · bookings · admin · images"]
    FN --> EX
  end

  DB[("PostgreSQL<br/>Neon (prod) · PGlite (local/tests)<br/>schema: scripts/schema.sql")]
  MJ["Mailjet SMTP<br/>in-v3.mailjet.com<br/>(OTP email via Nodemailer)"]
  GM["Google Maps JS API<br/>maps.googleapis.com<br/>(optional; SVG plan fallback)"]

  SPA -- "GET /, /book, /admin…<br/>(rewritten to /index.html)" --> CDN
  SPA -- "fetch /api/* · JSON<br/>cookie: session + session.sig" --> FN
  EX -- "pg Pool (max 3)<br/>SQL + transactions" --> DB
  EX -- "SMTP 587 STARTTLS" --> MJ
  SPA -- "script tag, VITE_GOOGLE_MAPS_API_KEY" --> GM
```

**Request path in one line:** browser → Vercel rewrite → `api/index.js` → Express middleware (JSON body, signed cookie, `Cache-Control: no-store`, schema check, status sweep) → router → service → PostgreSQL → JSON.

**Design choices that shape everything else:**

| Choice | Why | Where |
|---|---|---|
| No background jobs. Time-based statuses advance in a sweep before each relevant request. | Serverless functions have no cron or long-lived process. The sweep is idempotent and cheap. | `sweepStatuses` in `src/services/data.js` |
| The schema upgrades itself on the first request. | A deploy ships code at once; a forgotten manual migration would break every query. | `ensureSchema` in `src/migrate.js` |
| No derived tables. The credit score, floor states and analytics are computed from `bookings`. | Nothing can drift out of sync. | `credit.js`, `floor.js`, `analytics.js` |
| Rules live on the server; the client mirrors them only to show them. | A modified client cannot bypass a rule. | `rules.js`, `limits.js`, `session.js` |
| Admin-editable numbers live in `app_settings`, not constants. | Policies change without a redeploy, with history. | `src/services/settings.js` |
| Thailand time everywhere (`Asia/Bangkok`, fixed +07:00). | Vercel runs in UTC. | `src/dates.js` |

---

## 2. Annotated file map

```text
Expo_Final/
├── api/index.js                 Vercel entry. Re-exports the Express app; all /api/* land here.
├── vercel.json                  Build (npm run vercel-build → public/), /api/* → api/index, SPA fallback,
│                                and includeFiles scripts/schema.sql so the function can migrate.
├── package.json                 Server deps + root scripts (dev, build, test, lint, typecheck, db:*).
├── .env.example                 Every server variable, commented.
│
├── src/                         Express API (Node ESM)
│   ├── index.js                 App: JSON parser, cookie-session, no-store, ensureSchema, sweep middleware,
│   │                            routers, local static hosting, error handler.
│   ├── env.js                   Loads .env; requireEnv() fails fast on a missing variable.
│   ├── db.js                    pg Pool (PG_POOL_MAX, default 3), query(), transaction(fn).
│   ├── migrate.js               migrate(): advisory lock + scripts/schema.sql; ensureSchema middleware.
│   ├── session.js               currentUserId, requireLogin, requireRole/roleGuard (role read from DB each request).
│   ├── http.js                  HttpError(status, message, extra) and wrap() for async handlers.
│   ├── dates.js                 Bangkok time: todayBangkok, slotStart/slotEnd, currentSlot, CHECKIN_EARLY_MINUTES = 10.
│   ├── routes/
│   │   ├── auth.js              /auth/login, logout, me, features (the public policy).
│   │   ├── otp.js               /auth/register/request|verify, /auth/password/forgot|reset.
│   │   ├── spaces.js            /spaces, /spaces/:id, /spaces/:id/availability.
│   │   ├── bookings.js          Create, list, cancel, check-in, Break, resume, check-out, invite/join, credit.
│   │   ├── admin.js             Staff: checkin, floor, analytics. Admin: settings, staff, catalog, buildings,
│   │   │                        hours, overrides, maintenance, spaces, zones, seats, images.
│   │   └── images.js            GET /images/:id (public, cached one year).
│   └── services/
│       ├── data.js              SQL for spaces/bookings, sweepStatuses, loadSchedules, slotAvailability,
│       │                        findSpace, bookingsForUser, GROUP_MIN (meeting-room minimum).
│       ├── rules.js             Pure validators: date/slot, opening hours, still bookable, capacity, join,
│       │                        staff check-in, describeRules.
│       ├── limits.js            Per-person limits in the booking transaction: daily cap, credit tiers; admins exempt.
│       ├── settings.js          SETTING_SPECS (defaults + ranges), getSettings, updateSettings (+ audit),
│       │                        loadPolicy, publicPolicy, INVITE_TTL_MIN.
│       ├── session.js           SESSION_RULES (meal windows), Break / resume / check-out, bookableUntil.
│       ├── credit.js            CREDIT_POLICY, creditEvents (from bookings), scoreFrom, creditFor.
│       ├── floor.js             seatState, buildFloor, loadFloor, cleared flag (Patrol).
│       ├── analytics.js         computeAnalytics (rates, density heatmap), loadAnalytics.
│       ├── spaceLayout.js       Seating modes, zones, seats, capacity sync.
│       ├── staff.js             syncRole (ADMIN_EMAILS / STAFF_EMAILS / staff_emails), staff list.
│       ├── otp.js               OTP_POLICY, HMAC code hashing, send limits.
│       ├── mailer.js            Nodemailer transport (Mailjet defaults); console fallback without SMTP.
│       ├── emailTemplates.js    Thai OTP and "account exists" emails.
│       └── images.js            Image validation by magic bytes, storage in the images table.
│
├── shared/                      Plain JS imported by both client and server
│   ├── hours.js                 Opening hours: weekly + overrides + maintenance → slots for a date.
│   ├── seatingModes.js          FIXED_SEAT / FREE_SEATING / HYBRID rules.
│   └── spaceOptions.js          Facility and rule presets, groupMinimum, needsGroup.
│
├── scripts/
│   ├── schema.sql               The whole schema, additive and idempotent (applied by migrate.js).
│   ├── setup-db.js              npm run db:setup: schema + sample data.
│   ├── seed-data.js             Sample buildings, spaces, seats (used only by setup-db.js).
│   └── local-db.js              npm run db:local: PGlite over a Postgres socket on 127.0.0.1:5433.
│
├── tests/                       node --test suites (PGlite in memory, no server needed)
│   ├── rules / seating-modes / slot-range / hours / geo        pure rules
│   ├── seat-session / session-server                           Break, resume, check-out, sweep
│   ├── credit / policy                                         score, settings, audit, caps, exemptions
│   ├── floor                                                   floor states, Patrol, analytics
│   ├── i18n                                                    every Thai string translated, placeholders kept
│   ├── english-names                                           name_en CRUD through the real admin/spaces routers, fallbacks
│   └── otp / mailer / rbac / staff-and-options                 auth, email, roles
│
├── client/
│   ├── index.html               Fonts, dark theme default (data-theme), root div.
│   ├── vite.config.js           React + Tailwind plugins, build → ../public, /api proxy → :3000.
│   ├── .env.example             VITE_GOOGLE_MAPS_API_KEY, VITE_GOOGLE_MAPS_MAP_ID.
│   └── src/
│       ├── main.jsx, App.jsx    Router: public (login, register, onboarding), app (home, book, my-bookings,
│       │                        bookings/:id, join/:token), admin (floor, scan, patrol, analytics; admin-only:
│       │                        spaces, staff, policies). Admin pages are lazy-loaded.
│       ├── context/             AuthContext (user + role), bookings.js (useMyBookings, useCredit).
│       ├── services/            api.js (fetch wrapper, 401 handler), auth, spaces, bookings, admin,
│       │                        features.js (features store + usePolicy), policy.js (defaults, alert helpers).
│       ├── hooks/               usePolling, useNow, useGeolocation, useGoogleMaps, useTheme, useSeatSessionLogic.
│       ├── pages/               HomePage, BookPage, MyBookingsPage, BookingDetailPage, JoinGroupPage,
│       │                        LoginPage, RegisterPage, OnboardingPage.
│       ├── pages/admin/         StaffWorkspacePages (Floor, Patrol, Policies, Analytics), ManageSpacesPage,
│       │                        ManageStaffPage, ScanCheckinPage.
│       ├── components/          BookingDrawer, InteractiveTimePicker, SeatMap, ActivePassCard, QRScannerModal,
│       │                        CheckinQR, QRInvite, CreditScoreCard, CampusMapHero, ui.jsx …
│       ├── components/admin/    AdminSpaceConfig (layout builder), OperatingHours, CoordinatePicker, ImageUploader.
│       ├── i18n/                index.js (language store, t, locale), en.js (English, keyed by Thai), shared.js.
│       ├── utils/               slotRange, timeRange, seats, session, seatMonitor, camera, density, format …
│       └── styles/app.css       Design tokens (Tailwind v4 @theme), light and dark.
│
├── public/                      Build output (git-ignored). Served by Vercel's CDN or by npm start.
└── docs/                        This file, SETUP, PROJECT_OVERVIEW, DESIGN_ARCHITECTURE, figma-handoff/.
```

---

## 3. Stack, tools and external APIs

### 3.1 Libraries

| Layer | Library | Used for | Where |
|---|---|---|---|
| UI | `react` 19, `react-dom` 19 | Components, `useSyncExternalStore` for the shared policy store | `client/src` |
| Routing | `react-router-dom` 7 | Routes, guards (`ProtectedRoute`, `AdminRoute`) | `App.jsx` |
| Styling | `tailwindcss` 4 + `@tailwindcss/vite` | Utility classes on top of tokens in `@theme` | `styles/app.css` |
| Icons | `lucide-react` | Every icon (nav, buttons, callouts) | throughout |
| QR display | `qrcode.react` (`QRCodeSVG`) | The booking's check-in QR, the meeting-room invite QR | `CheckinQR.jsx`, `QRInvite.jsx` |
| QR scan (staff) | `@yudiel/react-qr-scanner` (`Scanner`) | Staff scan a group's booking QR and count heads | `pages/admin/ScanCheckinPage.jsx` |
| QR decode fallback | `zxing-wasm` | Decoding where the browser has no `BarcodeDetector`; the WASM file is served from our own build | `QRScannerModal.tsx`, `ScanCheckinPage.jsx` |
| Build | `vite` 8, `@vitejs/plugin-react` | Dev server with `/api` proxy, production build to `public/` | `client/vite.config.js` |
| Types / lint | `typescript` 5 (`tsc -p client`), `oxlint` | `npm run typecheck`, `npm run lint` | `client/` |
| HTTP server | `express` 5 | Routing, async errors | `src/` |
| Session | `cookie-session` | Signed, `httpOnly`, `sameSite=lax` cookie holding `userId`; `secure` in production; 7 days | `src/index.js` |
| Passwords | `bcryptjs` | Password hashes; a dummy compare for unknown emails (constant time) | `routes/auth.js`, `routes/otp.js` |
| Database | `pg` | Connection pool, parameterised queries, transactions | `src/db.js` |
| Email | `nodemailer` | SMTP to Mailjet | `services/mailer.js` |
| Local DB | `@electric-sql/pglite`, `@electric-sql/pglite-socket` | Postgres in WASM for local dev (`npm run db:local`) and every test | `scripts/local-db.js`, `tests/` |
| Dev | `concurrently` | `npm run dev` runs API and web together | `package.json` |

### 3.2 Browser APIs

| API | Used for | Lifecycle and fallbacks | Where |
|---|---|---|---|
| **Geolocation** (`navigator.geolocation.getCurrentPosition`) | Sort buildings by distance on the home page | High accuracy, 8 s timeout, 60 s cache. States: `locating`, `ok`, `denied`, `error`, `unavailable`, with a retry. | `hooks/useGeolocation.js`, `utils/distance.js` |
| **Camera** (`navigator.mediaDevices.getUserMedia`, rear camera) | Student seat scanner: check in, Break, resume, check out by scanning | The modal owns the stream. Every exit path calls `MediaStreamTrack.stop()` on all tracks: a successful scan, the camera toggle, cancel, close, Escape, scrim click, the page going to the background, the session ending, and unmount. A stream that arrives after the modal closed is stopped at once. Camera errors map to Thai messages; typing the `BK-` code always works. Needs HTTPS or localhost. | `components/QRScannerModal.tsx`, `utils/camera.ts` (`stopStream`, `cameraMessage`) |
| **BarcodeDetector** | Native QR decoding | Used when present; otherwise `zxing-wasm` decodes canvas frames | `QRScannerModal.tsx` |
| **localStorage** | Theme choice (`seatsense-theme`: `light` or `dark`) | Dark is the default from `index.html` | `hooks/useTheme.js` |
| **sessionStorage** | Whether the developer monitor panel is open | Per tab | `components/DevMonitor.jsx` |
| **Cookies** | `session` + `session.sig` (cookie-session) | Set by the server only. `httpOnly`, so JavaScript cannot read it. The API is same-origin, so the browser sends it with every `fetch('/api/…')` without extra options. | `src/index.js`, `client/src/services/api.js` |
| **Clipboard** | Copy a meeting-room invite link | Shows a failure state if denied | `components/QRInvite.jsx` |

### 3.3 External services

| Service | Role | Configuration | Without it |
|---|---|---|---|
| **Vercel** | Hosting: CDN for `public/`, one Node function for `/api/*` | `vercel.json`; environment variables in the project settings | Run `npm start` (Express serves both) |
| **Neon** (or any PostgreSQL) | The database | `DATABASE_URL` (with `sslmode=require`), `PG_POOL_MAX` | Local: `npm run db:local` (PGlite on port 5433, `PG_POOL_MAX=1`) |
| **Mailjet SMTP** | Delivers OTP codes for sign-up and password reset | `SMTP_HOST` (default `in-v3.mailjet.com`), `SMTP_PORT` (587 STARTTLS / 465 TLS), `SMTP_USER` = API key, `SMTP_PASS` = secret, `MAIL_FROM` = a verified sender | Codes are printed to the server console |
| **Google Maps JavaScript API** | Live campus map with building pins | `VITE_GOOGLE_MAPS_API_KEY` (and optional `VITE_GOOGLE_MAPS_MAP_ID`) in `client/.env` | A built-in SVG campus plan. A bad key, exhausted quota or blocked script is detected (no tiles within 8 s) and the plan is used for the rest of the tab. |

### 3.4 Environment variables (server)

| Variable | Required | Meaning |
|---|:-:|---|
| `DATABASE_URL` | ✓ | PostgreSQL connection string |
| `SESSION_SECRET` | ✓ | Signs the session cookie; also the OTP key if `OTP_SECRET` is unset |
| `OTP_SECRET` | | HMAC key for OTP hashes |
| `ADMIN_EMAILS`, `STAFF_EMAILS` | | Comma-separated KMUTT addresses given a role at sign-in |
| `SMTP_*`, `MAIL_FROM` | | Mailjet settings (above) |
| `PG_POOL_MAX` | | Pool size, default 3; must be 1 with PGlite |
| `INVITE_TTL_MINUTES` | | Minutes after the hour starts that a meeting-room group has to fill (default 15) |
| `MAX_IMAGE_MB` | | Photo upload limit (default 3) |
| `AUTO_MIGRATE` | | `false` turns off the schema check on first request |
| `PORT` | | Local port (default 3000) |

---

## 4. Backend internals

### 4.1 Middleware pipeline

Every request passes through `src/index.js` in this order:

```mermaid
flowchart TD
  R["Request /api/..."] --> J["express.json (10 kB limit)"]
  J --> C["cookie-session<br/>verifies session.sig, sets req.session"]
  C --> N["Cache-Control: no-store"]
  N --> H{"/api/health?"}
  H -- yes --> OK["{ ok: true }"]
  H -- no --> M["ensureSchema(pool)<br/>first request per instance only"]
  M --> A["/api/auth → authRouter + otpRouter"]
  M --> I["/api/images → imagesRouter"]
  M --> S{"/api/spaces · /api/bookings<br/>/api/admin/checkin ?"}
  S -- yes --> SW["sweepStatuses()"]
  SW --> RT["spaces / bookings / admin routers"]
  S -- no --> RT
  RT --> G["requireLogin / staffOnly / adminOnly<br/>(role read from DB each time)"]
  G --> SV["services → PostgreSQL"]
  SV --> E{"error?"}
  E -- HttpError --> EH["status + { error } (Thai message)"]
  E -- none --> JS["JSON response"]
```

`/api/admin/floor` and `/api/admin/analytics` are not in the sweep middleware list; their services call `sweepStatuses` themselves before reading.

### 4.2 Auto-migration

`ensureSchema` runs `migrate(pool)` once per server instance and holds every other request until it finishes. A failure answers 503 and is retried on the next request.

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser
  participant E as Express (cold instance)
  participant M as migrate.js
  participant P as PostgreSQL
  B->>E: First /api request after a deploy
  E->>M: ensureSchema: ready ??= migrate(pool)
  M->>P: BEGIN
  M->>P: SELECT pg_advisory_xact_lock(724310001)
  Note over M,P: Other cold instances wait on the lock<br/>instead of running the schema at the same time
  M->>P: scripts/schema.sql (CREATE … IF NOT EXISTS, ADD COLUMN IF NOT EXISTS, guarded UPDATEs)
  M->>P: Link spaces to buildings (INSERT … ON CONFLICT DO NOTHING, UPDATE)
  M->>P: COMMIT
  M-->>E: ready resolved
  E->>E: next() → route
  Note over E: Later requests on this instance skip straight to the route.<br/>On error: 503, and ready = null so the next request retries.
```

### 4.3 The status sweep

There is no scheduler. `sweepStatuses(db, { at, checkinWindowMin })` in `src/services/data.js` advances every booking whose time has passed. It runs before each `/api/spaces`, `/api/bookings` and `/api/admin/checkin` request, and inside `loadFloor` and `loadAnalytics`. Each step is one `UPDATE`, safe to repeat. The check-in window comes from the admin's `checkin_window_min` setting.

```mermaid
flowchart TD
  S0(["sweepStatuses(at)"]) --> S1["1 · Unfilled groups expire<br/>pending_group AND invite_expires_at &lt; at<br/>→ expired, invite_token = NULL"]
  S1 --> S2["2 · Back-to-back auto check-in<br/>confirmed, hour has started, self check-in space,<br/>same owner + seat/zone held the previous hour, checked in,<br/>not checked out, no Break → checked_in"]
  S2 --> S3["3 · No-show<br/>confirmed, self check-in space,<br/>start + checkin_window_min ≤ at<br/>→ completed, end_reason NO_SHOW"]
  S3 --> S4["4 · Break overrun<br/>checked_in, break_until ≤ at, before the hour ends<br/>→ completed, end_reason OVERTIME_BREAK"]
  S4 --> S5["5 · Hour finished<br/>confirmed or checked_in, end &lt; at<br/>→ completed, end_reason NO_SHOW (never checked in),<br/>ENDED_ON_BREAK or TIME_UP"]
```

"Self check-in space" means any category except `meeting`; meeting rooms are checked in by staff.

### 4.4 Booking lifecycle

```mermaid
stateDiagram-v2
  [*] --> pending_group: meeting room with a group minimum
  [*] --> confirmed: seat, walk-in zone, or room without a minimum

  pending_group --> confirmed: members joined ≥ minimum (POST /bookings/join/:token)
  pending_group --> expired: invite deadline passed (sweep 1)
  pending_group --> cancelled: owner cancels

  confirmed --> checked_in: self check-in (−10 … +window min)
  confirmed --> checked_in: staff headcount (meeting room)
  confirmed --> checked_in: previous hour still in use (sweep 2)
  confirmed --> cancelled: owner cancels (late_cancel if < 30 min before start)
  confirmed --> completed: NO_SHOW (sweep 3 or 5)

  state checked_in {
    [*] --> in_use
    in_use --> on_break: POST /:id/break (once per booking)
    on_break --> in_use: POST /:id/resume
  }

  checked_in --> completed: CHECKED_OUT (POST /:id/checkout)
  checked_in --> completed: TIME_UP (sweep 5)
  checked_in --> completed: OVERTIME_BREAK (sweep 4)
  checked_in --> completed: ENDED_ON_BREAK (hour ended during the Break)

  completed --> [*]
  cancelled --> [*]
  expired --> [*]
```

`pending_group`, `confirmed` and `checked_in` hold the place (`BLOCKING` in `data.js`). `completed` frees it at once, so a seat is bookable again right after a check-out. The unique index `one_active_seat_booking` makes double-booking a numbered seat impossible even under a race.

### 4.5 Booking validation

`POST /api/bookings` books one hour. The drawer books a multi-hour range as one request per hour, and cancels the ones already made if a later hour fails.

```mermaid
sequenceDiagram
  autonumber
  actor U as Student
  participant D as BookingDrawer
  participant R as routes/bookings.js
  participant RU as rules.js
  participant L as limits.js
  participant P as PostgreSQL

  U->>D: Pick date, time range, zone, seat
  D->>D: Client checks (show only): window days, busy hours, daily cap, credit tier
  D->>R: POST /api/bookings { spaceId, date, slot, seatId?, zoneId? }
  Note over R: sweep middleware already ran
  R->>P: loadPolicy() (app_settings)
  R->>RU: validateDateAndSlot(date, slot, now, policy.bookingWindowDays)
  R->>P: BEGIN
  R->>P: lockUser (SELECT … FOR UPDATE), then findSpace(lock)
  R->>RU: validateOpeningHours(space, date, slot)
  R->>RU: validateStillBookable(space, date, slot, now, policy.session)
  R->>L: enforceBookingLimits(userId, date, policy)
  L->>P: role = admin? → skip
  L->>P: enforceDailyCap: hoursBookedOn ≥ maxHoursPerDay → 403
  L->>P: enforceCredit: suspended → 403, limited and already booked that day → 403
  R->>P: userHasBookingInSlot → 409
  R->>RU: validateCapacity(space, takenInSlot, seatId, zoneId) → 409 if full or seat taken
  R->>P: INSERT bookings (confirmed | pending_group + invite_token, invite_expires_at)
  R->>P: INSERT booking_participants (owner)
  R->>P: COMMIT
  alt unique index violation (23505)
    R-->>D: 409 "ที่นั่งนี้ถูกจองแล้ว"
  else success
    R-->>D: 201 { booking }
  end
```

| Check | Rule | Status | Code |
|---|---|:-:|---|
| Date and slot | Valid date, a slot `HH:00`, today … today + `bookingWindowDays`, hour not over | 400 | `validateDateAndSlot` |
| Opening hours | Inside the building's hours for that date (weekly, overrides, maintenance) | 409 | `validateOpeningHours`, `shared/hours.js` |
| Still bookable | Seats and walk-in: before start + check-in window. Meeting rooms: before the hour ends. | 409 | `validateStillBookable`, `bookableUntil` |
| Daily cap | Hours held that day < `maxHoursPerDay` (0 = no cap). Not for admins. | 403 | `enforceDailyCap` |
| Credit tier | Suspended: no booking. Limited: one booking per day. Off when credit is disabled. Not for admins. | 403 | `enforceCredit` |
| One place per hour | No other active booking (owned or joined) in that hour | 409 | `userHasBookingInSlot` |
| Capacity | Seat free, zone below capacity, room free | 409 | `validateCapacity` |

### 4.6 Check-in, Break and check-out

```mermaid
sequenceDiagram
  autonumber
  actor U as Student
  participant C as ActivePassCard / QRScannerModal
  participant R as routes/bookings.js
  participant S as services/session.js
  participant P as PostgreSQL
  U->>C: Scan seat QR, or tap Check in
  C->>C: getUserMedia → decode → MediaStreamTrack.stop()
  C->>R: POST /bookings/:id/checkin
  R->>P: lock booking, window = start −10 min … min(start + checkin_window_min, end)
  R-->>C: checked_in
  U->>C: Break
  C->>R: POST /bookings/:id/break
  R->>S: startBreak(now, policy.session)<br/>break_min, or meal_break_min inside 11:30–13:30 / 17:00–19:00
  S->>P: break_started_at, break_until, break_used = true
  U->>C: Back (before break_until)
  C->>R: POST /bookings/:id/resume
  U->>C: Leave early
  C->>R: POST /bookings/:id/checkout → completed, CHECKED_OUT (no penalty)
```

Meeting rooms skip self check-in: staff open `/admin/scan`, scan the booking QR (`@yudiel/react-qr-scanner`), and confirm a headcount between the room's minimum and its capacity (`POST /api/admin/checkin/:code`, `validateStaffCheckin`).

### 4.7 Policy (admin-editable rules)

The numbers behind the rules are rows in `app_settings`, edited at `/admin/policies`:

```mermaid
sequenceDiagram
  autonumber
  actor A as Admin
  participant PP as PoliciesPage
  participant R as routes/admin.js
  participant ST as services/settings.js
  participant P as PostgreSQL
  participant F as features store (client)
  A->>PP: Open /admin/policies
  PP->>R: GET /api/admin/settings
  R-->>PP: { settings, audit }
  A->>PP: Edit fields (range-checked live), see before → after
  PP->>R: PUT /api/admin/settings { settings }
  R->>P: BEGIN
  R->>ST: updateSettings(client, settings, userId)
  ST->>ST: validValue for every key (else 400, nothing written)
  ST->>ST: meal_break_min ≥ break_min
  ST->>P: For each changed key: UPSERT app_settings + INSERT settings_audit (old → new, who)
  R->>P: COMMIT
  R-->>PP: { settings, audit }
  PP->>F: setFeatures + loadFeatures({ force: true })
  Note over F: Every usePolicy() consumer re-renders<br/>with the new values (timers, limits, copy)
```

| Key | Default | Range | Feeds |
|---|---|---|---|
| `credit_score_enabled` | `true` | boolean | Credit card, `/bookings/credit`, `enforceCredit` |
| `checkin_window_min` | 15 | 5–30 | Sweep step 3, check-in, `bookableUntil`, floor states |
| `break_min` | 30 | 10–60 | `startBreak` |
| `meal_break_min` | 45 | 10–90, ≥ `break_min` | `startBreak` inside meal windows |
| `booking_window_days` | 7 | 1–14 | `validateDateAndSlot`, drawer date strip |
| `max_hours_per_day` | 0 (no cap) | 0–12 | `enforceDailyCap` |
| `exam_mode` | `false` | boolean | Uses the stricter of normal and exam values |
| `exam_window_days` | 3 | 1–14 | Booking window while exam mode is on |
| `exam_max_hours_per_day` | 2 | 1–12 | Daily cap while exam mode is on |
| `no_show_points` | −10 | −30–0 | `creditEvents` |
| `late_cancel_points` | −3 | −30–0 | `creditEvents` |
| `overtime_break_points` | −5 | −30–0 | `creditEvents` |
| `completed_points` | +2 | 0–10 | `creditEvents` |
| `default_group_min` | 3 | 0–50 | Meeting rooms without their own minimum (capped at capacity) |

Not editable in the app: meal windows (`SESSION_RULES`), credit thresholds 70 / 40, suspension 7 days, reset score 50, late-cancel window 30 min and booking grace 5 min (`CREDIT_POLICY`), check-in opening 10 min early (`CHECKIN_EARLY_MINUTES`), and the group window (`INVITE_TTL_MINUTES`).

`loadPolicy(db)` turns the rows into `{ creditEnabled, session, credit, examMode, bookingWindowDays, maxHoursPerDay, defaultGroupMin }`. `publicPolicy()` is the read-only subset `GET /api/auth/features` returns. The client reads it with `usePolicy()` and falls back to the defaults in `client/src/services/policy.js` until it loads.

### 4.8 Credit score

No table stores the score. `creditEvents` reads the user's own finished bookings and turns each into points with the current policy, and `scoreFrom` folds them in time order:

| Event (from `bookings`) | Default points |
|---|---|
| `completed` after a check-in (`TIME_UP`, `CHECKED_OUT`, `ENDED_ON_BREAK`) | +2 |
| `completed` without a check-in (`NO_SHOW`) | −10 |
| `completed` with `end_reason = OVERTIME_BREAK` | −5 |
| `cancelled` with `late_cancel = true` | −3 |

Late cancels count at the moment of cancelling; the rest at the end of their hour. The score starts at 100 and stays within 0–100. The tier is *normal* at 70 or above. Below 70 it is *limited* (one booking per day). Below 40 it is *suspended* for 7 days, then restarts at 50. Because the score is recomputed every time, a change to the points in Policies also re-scores past events.

### 4.9 Floor monitor, Patrol and analytics

```mermaid
flowchart LR
  subgraph Read["GET /api/admin/floor[/:spaceId] (staff)"]
    F1["sweepStatuses"] --> F2["Bookings for today's current hour<br/>+ NO_SHOW / OVERTIME_BREAK released this hour, not cleared"]
    F2 --> F3["seatState(booking, now, session)"]
    F3 --> F4["available · reserved · occupied · break · alert(noshow | break)"]
    F4 --> F5["buildFloor: seats, walk-in zone counts, counters"]
  end
  F5 --> UI1["FloorMonitorPage (polls)"]
  F5 --> UI2["PatrolPage: alerts grouped by building · floor"]
  UI2 -- "Clear → 5 s undo" --> CL["POST / DELETE /api/admin/floor/cleared/:bookingId<br/>bookings.cleared_at, cleared_by"]

  subgraph An["GET /api/admin/analytics?days=7|30 (staff)"]
    A1["sweepStatuses"] --> A2["Bookings in range (all spaces)<br/>+ building schedules"]
    A2 --> A3["computeAnalytics: rates + outcomes (seat spaces),<br/>hourly occupancy 08–20, utilization per space and type<br/>(meeting rooms in room-hours), space × hour heatmap"]
  end
  A3 --> UI3["AnalyticsPage: KPI cards + AnalyticsCharts<br/>(hourly columns, utilization bars, outcome bar)"]
```

A released seat stays in the Patrol queue for `RELEASED_ALERT_MIN` (60 min) unless staff clear it.

Analytics percentages are people checked in ÷ places open, counted only for slots that have started; a value is `null` (not 0) when nothing was open. Rates, outcomes, the hourly chart and the heatmap cover seat spaces; a meeting room offers one place per open slot, so it appears only in utilization. The charts (`client/src/components/AnalyticsCharts.jsx`) are plain HTML/CSS with no chart library; each has a legend or direct labels and a table view, and the status fills (`--color-chart-good/warn/bad`) were checked for colour-blind separation on both themes.

### 4.10 Sign-up and sign-in

```mermaid
sequenceDiagram
  autonumber
  actor U as Student
  participant W as RegisterPage
  participant O as routes/otp.js
  participant P as PostgreSQL
  participant M as Mailjet SMTP
  U->>W: Name, @mail.kmutt.ac.th, password
  W->>O: POST /auth/register/request
  O->>P: Rate limits (otp_send_log: 5/email/h, 100/IP/h, 60 s cooldown)
  O->>P: otp_verifications: HMAC-SHA256(code), pending name + bcrypt hash, expires in 10 min
  O->>M: 6-digit code (or console without SMTP)
  O-->>W: Same answer whether or not the account exists
  U->>W: Enter code
  W->>O: POST /auth/register/verify { email, code }
  O->>P: Check hash (5 tries), create user (email_verified_at), syncRole
  O-->>W: 201 + Set-Cookie session
```

`POST /auth/login` accepts only KMUTT addresses, compares with bcrypt (a dummy hash for unknown emails), refuses unverified accounts, applies `ADMIN_EMAILS` / `STAFF_EMAILS` / `staff_emails` (`syncRole`) and sets `req.session.userId`. Every role check reads the role from the database, so a revoked role takes effect on the next request.

---

### 4.11 Localization (TH / EN)

```mermaid
flowchart LR
  SW["LanguageSwitch<br/>(app, admin, auth, onboarding)"] -- setLang --> ST["i18n store<br/>localStorage seatsense-lang<br/>html lang"]
  ST -- useSyncExternalStore --> APP["App re-renders in place<br/>(form state kept)"]
  APP --> T["t('ไทย', …values)"]
  T -- "lang = th" --> TH["Thai text as written"]
  T -- "lang = en" --> EN["en.js lookup:<br/>exact → trimmed → template match"]
  API["Server message (Thai)"] -- "api.js → t()" --> T
```

- The Thai source text is the dictionary key (gettext style), so Thai needs no lookup and a missing entry falls back to Thai rather than a blank.
- Runtime strings from the server or `shared/` (for example `เหลืออีก 3 ครั้ง`) are matched against the English keys that contain `{n}`; the most literal template wins and captured values are translated in turn.
- Module-level constants use getters (`get label() { return t('…') }`) or `tk()` markers translated where they are shown, so nothing is frozen in the language active at import time.
- Dates and times use `locale()` (`th-TH` / `en-GB`) with `timeZone: 'Asia/Bangkok'`; the time zone never follows the device.
- Emails (`src/services/emailTemplates.js`) stay Thai. Zones and custom facilities are shown as entered; the seed's `ชั้น N` floor labels read `Floor N`.
- **Building and space names** have an optional English name (`buildings.name_en`, `spaces.name_en`, nullable; empty is saved as NULL). The API returns `nameEn` and, for spaces and bookings, `buildingEn` (joined from the building, so renaming a building updates every space at once). The client shows them through `client/src/i18n/names.js`: `placeName(x)` / `buildingName(x)` pick the English name in English mode and fall back to the Thai name, so nothing renders blank. Grouping keys, URLs and map-pin codes keep using the Thai name or ids, so switching language never re-keys lists. Search (`nameSearchText`) matches both names in either mode.
- Admins enter both names in `/admin/spaces` (building editor, space editor, layout builder); see `docs/ux-audits/2026-12-13-english-names.md` for the form and layout decisions.
- `tests/i18n.test.js` parses every client file with the TypeScript compiler API and fails on Thai outside `t()`/`tk()`, on a key without English, or on English that drops a placeholder.

## 5. Data model and REST API

### 5.1 Entity-relationship diagram

```mermaid
erDiagram
  users ||--o{ bookings : owns
  users ||--o{ booking_participants : joins
  bookings ||--|{ booking_participants : has
  buildings ||--o{ spaces : contains
  buildings ||--o{ building_hours : "weekly hours"
  buildings ||--o{ building_hour_overrides : "date exceptions"
  spaces ||--o{ zones : "divided into"
  spaces ||--o{ seats : has
  zones |o--o{ seats : groups
  spaces ||--o{ bookings : "booked in"
  seats |o--o{ bookings : "numbered seat"
  zones |o--o{ bookings : "walk-in zone"
  images |o--o{ buildings : photo
  images |o--o{ spaces : photo
  images |o--o{ zones : photo
  users |o--o{ settings_audit : changed
  users |o--o{ app_settings : "updated by"
  users |o--o{ staff_emails : "added by"

  users {
    int id PK
    text email UK "lowercase @mail.kmutt.ac.th"
    text name
    text password_hash "bcrypt"
    text role "student | staff | admin"
    timestamptz email_verified_at
    timestamptz created_at
  }
  buildings {
    text id PK
    text name UK
    text name_en "optional English name"
    text description
    float lat
    float lng
    text image_id FK
    text maintenance_note "set = no bookings"
  }
  building_hours {
    text building_id PK, FK
    int weekday PK "1 Mon … 7 Sun"
    text mode "open | 24h | closed"
    text open_time
    text close_time
  }
  building_hour_overrides {
    text building_id PK, FK
    date on_date PK
    text status "open | closed | extended"
    text open_time
    text close_time
    text note
    int updated_by FK
  }
  spaces {
    text id PK
    text name
    text name_en "optional English name"
    text category "library | coworking | meeting"
    text building_id FK
    text building "name copy"
    text floor
    float lat
    float lng
    int capacity "synced from layout"
    int min_group_size "meeting; NULL = default"
    text seating_mode "FIXED_SEAT | FREE_SEATING | HYBRID"
    text_array amenities
    text_array rules
    text image_id FK
    timestamptz archived_at
  }
  zones {
    int id PK
    text space_id FK
    text name
    text seating_mode "FIXED_SEAT | FREE_SEATING"
    int capacity "walk-in only"
    text image_id FK
    int sort_order
  }
  seats {
    int id PK
    text space_id FK
    text label
    int zone_id FK
    timestamptz retired_at
  }
  bookings {
    text id PK "BK-XXXXXXXX"
    int owner_id FK
    text space_id FK
    int seat_id FK
    int zone_id FK
    date booking_date
    text slot "HH:00"
    text status "pending_group | confirmed | checked_in | cancelled | expired | completed"
    text invite_token UK
    timestamptz invite_expires_at
    text checkin_code UK "QR value"
    int expected_members
    int checked_in_count
    int checked_in_by FK
    timestamptz checked_in_at
    timestamptz break_started_at
    timestamptz break_until
    bool break_used
    timestamptz checked_out_at
    text end_reason "CHECKED_OUT | TIME_UP | ENDED_ON_BREAK | NO_SHOW | OVERTIME_BREAK"
    bool late_cancel
    timestamptz cleared_at
    int cleared_by FK
  }
  booking_participants {
    text booking_id PK, FK
    int user_id PK, FK
    timestamptz joined_at
  }
  images {
    text id PK
    text content_type
    int byte_size
    bytea data
  }
  staff_emails {
    text email PK
    int added_by FK
  }
  app_settings {
    text key PK
    jsonb value
    int updated_by FK
    timestamptz updated_at
  }
  settings_audit {
    int id PK
    text key
    jsonb old_value
    jsonb new_value
    int changed_by FK
    timestamptz changed_at
  }
  otp_verifications {
    int id PK
    text email
    text purpose "register | reset_password"
    text code_hash "HMAC-SHA256"
    text pending_name
    text pending_password_hash
    timestamptz expires_at
    int attempts
    timestamptz used_at
  }
  otp_send_log {
    int id PK
    text email
    text ip
    timestamptz sent_at
  }
```

**Integrity rules in the database:**

- `one_active_seat_booking`: unique `(seat_id, booking_date, slot)` while the status is `pending_group`, `confirmed` or `checked_in`.
- CHECK constraints on roles, statuses, categories, seating modes, hour formats and the KMUTT email pattern in `staff_emails`.
- `otp_verifications_live_idx`: one live code per email and purpose.
- Spaces and seats with history are archived or retired (`archived_at`, `retired_at`), never deleted, so old bookings still resolve.

### 5.2 REST API

All paths are under `/api`. Responses are JSON; errors are `{ error }` with a Thai message. "Login" means a valid session cookie. Bookings and spaces routes also run the sweep first.

**Health and account**

| Method | Path | Access | Body / query | Response |
|---|---|---|---|---|
| GET | `/health` | public | | `{ ok: true }` |
| POST | `/auth/register/request` | public | `{ name, email, password }` | `{ ok, expiresInSec, resendInSec }`, the same whether or not the account exists |
| POST | `/auth/register/verify` | public | `{ email, code }` | 201 `{ user }` + session cookie |
| POST | `/auth/login` | public | `{ email, password }` | `{ user }` + session cookie; 403 `email_unverified` |
| POST | `/auth/password/forgot` | public | `{ email }` | Uniform answer |
| POST | `/auth/password/reset` | public | `{ email, code, password }` | `{ user }`, signed in |
| POST | `/auth/logout` | public | | `{ ok: true }`, cookie cleared |
| GET | `/auth/me` | login | | `{ user: { id, email, name, role } }` |
| GET | `/auth/features` | login | | `{ features: { creditScore, policy } }` |

**Spaces**

| Method | Path | Access | Body / query | Response |
|---|---|---|---|---|
| GET | `/spaces` | login | | `{ spaces }` with `nameEn` / `buildingEn` (null when not set), hours, `seatingMode`, seats, zones, capacity, live density, `minGroupSize`, `ruleSummary` |
| GET | `/spaces/:id` | login | | `{ space }` |
| GET | `/spaces/:id/availability` | login | `?date=YYYY-MM-DD` | `{ day, slots: [{ slot, past, checkinClosed?, remaining, takenSeats?, zones? }] }` |

**Bookings**

| Method | Path | Access | Body / query | Response |
|---|---|---|---|---|
| GET | `/bookings` | login | | `{ bookings }` (owned and joined) |
| POST | `/bookings` | login | `{ spaceId, date, slot, seatId?, zoneId? }` | 201 `{ booking }`; 400 / 403 / 409 per §4.5 |
| GET | `/bookings/:id` | login (member) | | `{ booking }` |
| POST | `/bookings/:id/cancel` | owner | | `{ booking }`; sets `late_cancel` inside 30 min of start (not within 5 min of booking) |
| POST | `/bookings/:id/checkin` | owner | | `{ booking }`; not meeting rooms |
| POST | `/bookings/:id/break` | owner | | `{ booking }`; once per booking |
| POST | `/bookings/:id/resume` | owner | | `{ booking }` |
| POST | `/bookings/:id/checkout` | owner | | `{ booking }`; `CHECKED_OUT`, no penalty |
| GET | `/bookings/invite/:token` | login | | `{ booking }` preview (no check-in code) |
| POST | `/bookings/join/:token` | login | | `{ booking }`; confirms the room at the minimum |
| GET | `/bookings/credit` | login | | `{ credit: { score, tier, suspendedUntil, history, policy } }`; 404 while credit is off |
| GET | `/images/:id` | public | | Image bytes, `Cache-Control` one year |

**Staff (`staff` or `admin`)**

| Method | Path | Body / query | Response |
|---|---|---|---|
| GET | `/admin/checkin/:code` | | Booking found by check-in code or `BK-` id, with headcount limits and window |
| POST | `/admin/checkin/:code` | `{ headcount }` | Group checked in (`validateStaffCheckin`) |
| GET | `/admin/floor` | | `{ floors }`: every reading and co-working space (Patrol) |
| GET | `/admin/floor/:spaceId` | | One floor: seat states, zone counts, counters |
| POST / DELETE | `/admin/floor/cleared/:bookingId` | | Mark a released seat clear / undo |
| GET | `/admin/analytics` | `?days=7\|30` | Rates, outcomes, hourly occupancy, utilization per space and type, density heatmap |

**Admin (`admin`)**

| Method | Path | Body | Response / notes |
|---|---|---|---|
| GET | `/admin/settings` | | `{ settings, audit }` (last 20 changes) |
| PUT | `/admin/settings` | `{ settings: { key: value, … } }` | `{ settings, audit }`; 400 on any invalid value, nothing saved |
| GET | `/admin/staff` | | Staff list |
| POST | `/admin/staff` | `{ email }` | Grant staff (promotes an existing account at once) |
| DELETE | `/admin/staff/:email` | | Revoke |
| GET | `/admin/catalog` | | Buildings (`nameEn`), spaces (`nameEn`, `buildingEn`), zones, seats for the admin UI |
| POST | `/admin/buildings` | `{ name, nameEn?, description?, lat?, lng? }` | 201 `{ id }` (`nameEn` trimmed, ≤ 120, empty → null) |
| PATCH / DELETE | `/admin/buildings/:id` | fields | Update / delete |
| POST | `/admin/buildings/:id/hours/impact` | proposed change | Bookings affected, before saving |
| GET | `/admin/buildings/:id/booking-load` | | Upcoming booking load |
| PUT | `/admin/buildings/:id/hours` | `{ weekly, … }` | Weekly schedule |
| PUT / DELETE | `/admin/buildings/:id/overrides/:date` | `{ status: open \| closed \| extended, open?, close?, note? }` | Holiday, special or extended hours |
| POST | `/admin/buildings/maintenance` | `{ ids, on, note }` | Emergency switch for one or more buildings |
| POST | `/admin/spaces` | `{ name, nameEn?, buildingId, floor, category, seatingMode?, capacity?, zones?, seats?, minGroupSize?, amenities?, rules?, description?, lat?, lng? }` | Create a space and its layout in one call; capacity synced from the layout |
| PATCH / DELETE | `/admin/spaces/:id` | fields | Mode switch → 409 while live bookings exist; delete archives a space with history |
| POST | `/admin/spaces/:id/zones` | `{ name, seatingMode, capacity? }` | Add a zone |
| PATCH / DELETE | `/admin/zones/:id` | `{ name, seatingMode, capacity }` | 409 while the zone has live bookings |
| POST | `/admin/spaces/:id/seats` | `{ prefix, start, count, zoneId? }` or `{ labels }` | Add seats |
| PATCH / DELETE | `/admin/seats/:id` | `{ label, zoneId }` | Seats with history are retired |
| PUT / DELETE | `/admin/:kind/:id/image` | raw JPG / PNG / WebP | `kind` = `buildings`, `spaces` or `zones`; type checked by content |

---

## 6. Quality gates

| Command | What it checks |
|---|---|
| `npm test` | `node --test tests/*.test.js`: rules, seating modes, sessions and the sweep, credit, policy and audit, floor and analytics, OTP, mailer, roles, and i18n coverage (no Thai outside `t()`, an English entry for every key). Database suites run on in-memory PGlite. |
| `npm run typecheck` | `tsc -p client` over the TypeScript files and JSDoc types |
| `npm run lint` | `oxlint` over `client/`, including the React hooks rules |
| `npm run build` | Vite production build into `public/` |

All four must pass before a change goes to `main`.
