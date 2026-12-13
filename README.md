# Seatsense · seat.kmutt

Find and book study seats, walk-in co-working space and group rooms across KMUTT Bang Mod, then actually use them: QR check-in, one Break, early check-out and a transparent credit score keep booked seats from sitting empty.

- **Stack:** React 19 + Vite 8 + Tailwind v4 (`client/`) · Node.js + Express 5 (`src/`) · PostgreSQL (Neon in production, PGlite locally) · Mailjet SMTP for email codes · Google Maps (optional) · Vercel.
- **📐 System architecture and workflow:** [docs/SYSTEM_ARCHITECTURE_AND_WORKFLOW.md](docs/SYSTEM_ARCHITECTURE_AND_WORKFLOW.md): architecture and sequence diagrams, annotated file map, every library and browser API, backend internals (migration, status sweep, booking validation, policy, credit, floor and analytics), ER diagram and the full REST API. Start here for a technical walkthrough or presentation.
- **Other docs:** [docs/SETUP.md](docs/SETUP.md) (install, deploy, admin) · [docs/PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md) (architecture, flows, ERD, state machines, API and role matrix) · [docs/DESIGN_ARCHITECTURE.md](docs/DESIGN_ARCHITECTURE.md) (where each piece of UI lives).

---

## Quick start

Node.js **20.12+**.

```sh
npm run setup          # install server + client packages
cp .env.example .env   # set DATABASE_URL and SESSION_SECRET (+ ADMIN_EMAILS for /admin)
npm run db:setup       # create tables and load sample buildings/spaces/seats (safe to re-run)
npm run dev            # API on :3000 + web on http://localhost:5173
```

No Postgres installed? Run `npm run db:local` in another terminal (embedded PGlite on `127.0.0.1:5433`, data in `.pglite/`) and set:

```env
DATABASE_URL=postgres://postgres@127.0.0.1:5433/postgres
PG_POOL_MAX=1
```

Sign up at `/register` with an `@mail.kmutt.ac.th` address. Without `SMTP_USER` / `SMTP_PASS`, the 6-digit code is printed in the server console.

| Command | What it does |
|---|---|
| `npm test` | Node test runner: booking rules, seating modes, sessions, credit, OTP, RBAC (in-memory PGlite, no server needed) |
| `npm run typecheck` | `tsc` over the client (JS + TS) |
| `npm run lint` | oxlint over the client |
| `npm run build` | Production build of the client into the root `public/` |
| `npm start` | Serve API + built client on :3000 |

---

## Features

### Students
- **Email OTP sign-up and password reset**: `@mail.kmutt.ac.th` only. Codes last 10 minutes, allow 5 tries and can be resent after 60 s; the server stores only an HMAC of each code. Sessions are `httpOnly` cookies that last 7 days.
- **Live density and map**: the home page groups spaces by building with live crowding (green < 50 %, amber 50–79 %, red ≥ 80 %, refreshed every 20 s), sorted by distance when GPS is allowed. A Google Map is shown when a key is set; otherwise a built-in SVG campus plan.
- **Continuous interactive time picker**: drag the S/E handles on a 24-hour dial (or use the arrow keys, an hourly list, or the +1/+2/+3 h and "all day" presets) to book a multi-hour range in one go. The app books one 1-hour slot per hour and rolls the whole range back if any hour fails.
- **Three seating modes**, set per space by admins:

  | Mode | Student picks | Capacity |
  |---|---|---|
  | `FIXED_SEAT` · จองระบุที่นั่ง | A numbered seat on the seat map | Number of seats |
  | `FREE_SEATING` · Walk-in / นั่งอิสระ | Nothing, or a walk-in zone | Space capacity, or the sum of its walk-in zones |
  | `HYBRID` · ผสม | Either a numbered seat or a walk-in zone | Seats + walk-in zone capacities |

  Walk-in spaces and zones show a live capacity meter (booked / capacity).
- **Meeting rooms**: book the whole room for one hour, then invite friends by QR or link; the room is confirmed once the group minimum joins (default 3, set per room), otherwise the hold expires.
- **Active pass** on My Bookings: the QR pass, a live countdown ring, and one-tap actions.
  - **QR check-in**: opens 10 minutes before the hour, closes 15 minutes after it starts. Check in with the button, or scan the seat or space QR (or type the `BK-` code) in the in-app scanner. The camera stops (`MediaStreamTrack.stop()`) as soon as a scan succeeds or the scanner closes.
  - **Break**: one per hour, 30 minutes (45 minutes when it starts 11:30–13:30 or 17:00–19:00). The seat stays yours until the Break runs out.
  - **Resume**: back from Break before it ends.
  - **Check-out**: leave early with no penalty. The seat, and your own time slot, are free to book again at once.
  - **Back-to-back hours**: the next hour on the same seat checks itself in while you are still seated, so a 3-hour booking scans once.
- **Credit score** (can be switched off in Policies): starts at 100. The default points are below; admins can change them in Policies.

  | Event | Points |
  |---|---|
  | Hour completed after check-in (`TIME_UP` or `CHECKED_OUT`) | +2 |
  | No-show: not checked in 15 min after start (`NO_SHOW`) | −10 |
  | Break ran out before returning (`OVERTIME_BREAK`) | −5 |
  | Cancelled less than 30 min before start (free within 5 min of booking) | −3 |

  Below 70: one booking per day. Below 40: no bookings for 7 days, then the score resets to 50.
  The score is recomputed from booking history, so a change to the points applies to past events too.

### Staff
- **Scan check-in** (`/admin/scan`): scan or type a group booking's code, count heads and confirm (between the room's minimum and its capacity, from 10 minutes before the hour until it ends).
- **Floor monitor** (`/admin`): seat states and walk-in zone counts for the current hour, from live bookings.
- **Patrol** (`/admin/patrol`): seats the system released (no-show, Break overrun), to check and mark clear.
- **Analytics** (`/admin/analytics`): KPI cards (no-show and Break-overrun rates, average session, seats released today) and three dependency-free charts over 7 or 30 days:
  - hourly occupancy 08:00–20:00, coloured by the crowd thresholds (< 50 %, 50–79 %, ≥ 80 %), with hover, focus and tap tooltips;
  - utilization by space, grouped into library, co-working and meeting rooms (a meeting room counts in room-hours);
  - outcome breakdown of ended sessions: completed, Break overrun, no-show.
  Every chart has a data-table view; the space × hour heatmap is kept below.

### Everyone: Thai and English
- A **TH / EN switch** sits in the app header, the admin header and every public page (sign-in, register, reset, onboarding). Thai is the default; the choice is saved in `localStorage` (`seatsense-lang`) and mirrored to `<html lang>`. Switching re-renders in place, so half-filled forms keep what was typed.
- Dates, times and durations follow the language (`th-TH` / `en-GB`) and always use the Asia/Bangkok time zone.
- Server messages are translated on the client; emails stay in Thai.
- **Building and space names in both languages:** admins can give each building and space an optional English name in `/admin/spaces` (next to the Thai name, tagged TH / EN). English mode shows it everywhere: home, map, search, booking drawer, passes, floor monitor, Patrol and analytics. With no English name, English mode shows the Thai name. Search matches both names in either language. Zone names and custom facilities are shown as entered.

### Admins
- **Spaces** (`/admin/spaces`): buildings, opening hours, holiday and maintenance overrides, map pins, photos, facilities and rules, and per-space **seating mode** with fixed zones, seats and walk-in zones.
  - The layout builder ("เพิ่มพื้นที่") creates a space and its zones in one save.
  - The edit panel switches modes and edits walk-in capacities on existing spaces.
  - Capacity is recalculated from the layout. A mode switch is refused while the space has live or upcoming bookings.
- **Staff access** (`/admin/staff`): grant or revoke the staff role by email, no redeploy needed.
- **Policies** (`/admin/policies`): every field is saved in PostgreSQL (`PUT /api/admin/settings` → `app_settings`) and takes effect on the next request, with a change history (`settings_audit`).
  - Booking: advance window (days), hours per person per day (0 = no limit), the default meeting-room minimum.
  - Check-in and Break: check-in window, Break length, meal-time Break length.
  - Exam mode: a shorter window and a daily cap; the stricter of normal and exam values wins.
  - Credit: the switch and the points for each event.
  - Admins are exempt from the daily cap and the credit limits. Opening hours, capacity and check-in rules apply to everyone.

---

## Project structure

```text
client/                 React app (Vite) — builds into the root public/
  src/pages/            Home, Book, MyBookings, BookingDetail, JoinGroup, Login, Register, Onboarding
  src/pages/admin/      ManageSpaces, ManageStaff, ScanCheckin, StaffWorkspacePages (monitor, patrol, policies, analytics)
  src/components/       BookingDrawer, InteractiveTimePicker, ActivePassCard, QRScannerModal, SeatMap, VenuePhotoCard, ui.jsx …
  src/components/admin/ AdminSpaceConfig (layout builder), CoordinatePicker, ImageUploader, OperatingHours, OptionPicker
  src/hooks/            useSeatSessionLogic, usePolling, useGeolocation, useGoogleMaps, useTheme, useNow
  src/services/         API clients (auth, spaces, bookings, admin, features) + policy.js (shared client constants, alert queue helpers)
  src/i18n/             index.js (useLanguage, t, locale), en.js (English dictionary keyed by the Thai text), shared.js (localized shared/ helpers)
  src/utils/            seats, slotRange, timeRange, session, seatMonitor, camera, density, format …
  src/styles/app.css    Design tokens (Tailwind v4 @theme) and global styles
shared/                 Plain JS used by both client and server: hours, seatingModes, spaceOptions
src/                    Express API (never served to the browser)
  index.js              App, session cookie, routers, static hosting for npm start
  routes/               auth, otp, spaces, bookings, admin, images
  services/             data (SQL + status sweep), rules, session (check-in/Break/check-out), credit,
                        spaceLayout (seating modes + capacity), otp, mailer, emailTemplates, staff, images,
                        settings (admin policy + audit), limits (daily cap, credit tiers), floor, analytics
  migrate.js            Applies scripts/schema.sql on the first request after a start/deploy
scripts/                schema.sql (idempotent), seed-data.js, setup-db.js, local-db.js (PGlite)
tests/                  node --test suites
docs/                   SYSTEM_ARCHITECTURE_AND_WORKFLOW, SETUP, PROJECT_OVERVIEW, DESIGN_ARCHITECTURE, figma-handoff/
api/index.js            Vercel function entry (all /api/*)
vercel.json             /api/* → api/index.js, everything else → the SPA
DESIGN.md PRODUCT.md    Design map and product brief (read by design tooling)
```

The full REST API, ER diagram and backend workflow are in [docs/SYSTEM_ARCHITECTURE_AND_WORKFLOW.md](docs/SYSTEM_ARCHITECTURE_AND_WORKFLOW.md); product flows and the role matrix are in [docs/PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md).

---

## Where to change things

- **Booking rules:** `src/services/rules.js`. Double bookings are also blocked by unique indexes in `scripts/schema.sql`.
- **Check-in window, Break length, booking window, daily cap, exam mode, credit points, default group minimum:** in the app, at `/admin/policies`. Ranges and defaults are `SETTING_SPECS` in `src/services/settings.js`; `loadPolicy()` turns them into the rules every route uses, and the client reads them with `usePolicy()` (`client/src/services/features.js`).
- **Meal-time windows, credit thresholds, suspension length:** `SESSION_RULES` in `src/services/session.js` and `CREDIT_POLICY` in `src/services/credit.js`.
- **Seating modes and capacity sync:** `shared/seatingModes.js` and `src/services/spaceLayout.js`.
- **Wording and translations:** write Thai copy as `t('…')` (or `` t`… ${value}` ``) and add the English to `client/src/i18n/en.js`; `tests/i18n.test.js` fails on Thai outside `t()` and on a key with no English. English plurals use `{0|seat|seats}`.
- **Look and feel:** tokens in `client/src/styles/app.css`; see `docs/DESIGN_ARCHITECTURE.md`.
- **Sample data:** `scripts/seed-data.js`, used only by `npm run db:setup`. Manage live data in `/admin/spaces`.

## Known limitations

- Statuses (no-show, Break overrun, hour finished) are advanced by a sweep that runs before each API request, not by a background job.
- Sign-up checks the `@mail.kmutt.ac.th` domain and email ownership by OTP; it is not university SSO.
