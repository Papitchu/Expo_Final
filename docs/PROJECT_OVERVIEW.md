# Seatsense · Project overview

KMUTT smart study-space booking (seat.kmutt): find a space with room, book the right seat or a walk-in place for one or more hours, then prove you use it. QR check-in, one Break, early check-out and a credit score keep booked seats from sitting empty.

This document is for presentation and handoff. It covers:

1. [System architecture](#1-system-architecture)
2. [End-to-end flows](#2-end-to-end-flows): students (sign-up → booking → session → credit), meeting rooms, admin and staff
3. [Data model and state machines](#3-data-model-and-state-machines)
4. [Feature, policy, role and API reference](#4-reference)

Setup and deployment: [SETUP.md](SETUP.md). Where each piece of UI lives: [DESIGN_ARCHITECTURE.md](DESIGN_ARCHITECTURE.md).

> Diagram conventions: one idea per node and one focal (orange) node per diagram. Dashed arrows are optional or time-driven. Large flows are split into an overview plus details rather than drawn as one chart.

---

## 1. System architecture

```mermaid
flowchart LR
  user(["Student / Staff / Admin<br/>browser · phone"])

  subgraph vercel["Vercel"]
    cdn["Static hosting<br/>public/ · React SPA"]
    fn["Serverless function<br/>api/index.js → Express 5"]
  end

  db[("PostgreSQL · Neon<br/>schema.sql auto-migrated")]
  mail["Mailjet SMTP<br/>OTP email"]
  maps["Google Maps JS API<br/>optional campus map"]

  user -- "HTML · JS · CSS" --> cdn
  user -- "/api/* JSON + session cookie" --> fn
  fn -- "SQL (pg pool)" --> db
  fn -- "nodemailer" --> mail
  user -. "map tiles (VITE key)" .-> maps

  classDef focal fill:#FFF7ED,stroke:#C2410C,stroke-width:2px,color:#1C1917
  classDef ext fill:#FAFAF9,stroke:#A8A29E,color:#44403C
  class fn focal
  class mail,maps ext
```

| Layer | Folder | Technology | Responsibility |
|---|---|---|---|
| Web client | `client/` | React 19, Vite 8, React Router 7, Tailwind v4, lucide-react, qrcode.react, ZXing fallback | Pages, booking drawer and time picker, pass card, QR scanner, admin portal. Polls the API every 15–30 s. |
| Shared rules | `shared/` | Plain ES modules | Opening hours (`hours.js`), seating modes (`seatingModes.js`), facility and rule presets (`spaceOptions.js`). Imported by both sides. |
| API | `src/` | Node 20+, Express 5, cookie-session, bcryptjs, nodemailer | Auth and OTP, booking rules, session actions, status sweep, admin CRUD, image storage. |
| Database | `scripts/schema.sql` | PostgreSQL (Neon in production, PGlite locally) | All state, including photos (`images` bytea). Applied idempotently on the first request after each deploy (`src/migrate.js`). |
| Hosting | `vercel.json`, `api/index.js` | Vercel | `/api/*` goes to one function; every other path goes to the SPA. |

**Inside the API**: a request flows through these layers.

```mermaid
flowchart LR
  req["HTTP /api/*"] --> mw["Middleware<br/>JSON · session cookie · ensureSchema"]
  mw --> sweep["sweepStatuses()<br/>no-show · break overrun · time up"]
  sweep --> routes["Routers<br/>auth · otp · spaces · bookings · admin · images"]
  routes --> svc["Services<br/>rules · session · credit · spaceLayout · data"]
  svc --> pg[("Postgres<br/>transactions + row locks")]

  classDef focal fill:#FFF7ED,stroke:#C2410C,stroke-width:2px,color:#1C1917
  class sweep focal
```

There is no cron. Time-based status changes (no-show at +15 min, a Break that ran out, an hour that ended) are applied by `sweepStatuses()` before bookings and spaces are read, so every response is current.

---

## 2. End-to-end flows

### 2.1 Student journey: overview

```mermaid
flowchart TD
  A(["Open seat.kmutt"]) --> B{"Signed in?<br/>7-day cookie"}
  B -- no --> C["Sign up / log in<br/>@mail.kmutt.ac.th + email OTP"]
  B -- yes --> D["Home: live density by building<br/>GPS-sorted map"]
  C --> D
  D --> E["Book: pick a space<br/>search · filters · capacity meter"]
  E --> F["Booking drawer<br/>time · zone · seat"]
  F --> G["My Bookings: active pass<br/>QR · countdown"]
  G --> H["Session<br/>check-in · Break · check-out"]
  H --> I(["Credit score updated<br/>+2 / −5 / −10"])

  classDef focal fill:#FFF7ED,stroke:#C2410C,stroke-width:2px,color:#1C1917
  class F focal
```

### 2.2 Registration and login (email OTP)

```mermaid
sequenceDiagram
  autonumber
  actor S as Student
  participant W as Web (RegisterPage)
  participant A as API /api/auth
  participant DB as Postgres
  participant M as Mailjet

  S->>W: name, @mail.kmutt.ac.th email, password
  W->>A: POST /register/request
  A->>DB: rate limits (otp_send_log) + store HMAC(code) in otp_verifications
  A->>M: 6-digit code (10 min)
  M-->>S: email
  S->>W: enter code
  W->>A: POST /register/verify
  A->>DB: check HMAC, attempts ≤ 5 → INSERT users (email_verified_at)
  A-->>W: 201 + session cookie (7 days)
  Note over W,A: Later visits: POST /login (bcrypt). Forgot password uses the same OTP flow (/password/forgot → /password/reset).
```

### 2.3 Booking: Fixed, Walk-in or Hybrid

```mermaid
flowchart TD
  T["Step 1 · time picker<br/>drag S/E on the dial · presets · hourly list"] --> V{"Every hour bookable?<br/>open · not past check-in window · free · not already yours"}
  V -- no --> T
  V -- yes --> M{"Space seating mode"}
  M -- FIXED_SEAT --> Z1["Step 2 · fixed zone"] --> S1["Step 3 · seat on the map"]
  M -- FREE_SEATING --> Z2["Step 2 · walk-in zone<br/>or whole space · capacity meter"]
  M -- HYBRID --> Z3{"Step 2 · seat zone<br/>or walk-in zone?"}
  Z3 -- seat --> S1
  Z3 -- walk-in --> Z2
  S1 --> P["POST /api/bookings per hour<br/>{ seatId }"]
  Z2 --> P2["POST /api/bookings per hour<br/>{ zoneId } or none"]
  P --> R(["Confirmed · pass on My Bookings"])
  P2 --> R
  P -. "any hour fails" .-> X["Cancel the hours already made<br/>inside the 5-min no-penalty grace"]

  classDef focal fill:#FFF7ED,stroke:#C2410C,stroke-width:2px,color:#1C1917
  class M focal
```

The server re-checks everything inside one transaction, locking the user and then the space:

- Opening hours.
- The check-in window, which must still be open.
- Credit tier.
- One holding booking per user per hour.
- Seat or zone validity, and the space's total capacity.

A unique index also blocks two active bookings on one seat and hour.

### 2.4 Session: check-in, Break, Resume, check-out

```mermaid
flowchart TD
  R["Reserved hour"] --> W{"Inside check-in window?<br/>start −10 min … start +15 min"}
  W -- "scan seat/space QR, type BK- code,<br/>or tap Check in" --> O["In use"]
  W -. "+15 min, no check-in" .-> NS(["NO_SHOW · seat released · −10"])
  O --> BR["Break (once per hour)<br/>30 min · 45 min at meal times"]
  BR -- "Resume before it ends" --> O
  BR -. "Break runs out first" .-> OB(["OVERTIME_BREAK · released · −5"])
  O -- "Check out" --> CO(["CHECKED_OUT · +2<br/>seat and slot free at once"])
  BR -- "Check out" --> CO
  O -. "hour ends" .-> TU(["TIME_UP · +2"])
  O -. "next hour, same seat, still seated" .-> N["Next hour auto checked in"]

  classDef focal fill:#FFF7ED,stroke:#C2410C,stroke-width:2px,color:#1C1917
  class O focal
```

- The in-app scanner (`QRScannerModal`) reads QR codes with `BarcodeDetector`, or ZXing where that isn't available. It stops every camera track as soon as a scan succeeds or the dialog closes ("auto-off"), and a typed code works without a camera.
- The countdowns come from `useSeatSessionLogic` (`SESSION_POLICY`) and are display only. The server's `SESSION_RULES` decide every outcome.

### 2.5 Meeting rooms (group)

```mermaid
sequenceDiagram
  autonumber
  actor O as Organiser
  actor F as Friends
  participant A as API
  actor St as Staff

  O->>A: POST /bookings (meeting room, 1 hour)
  A-->>O: pending_group + invite QR (until start +15 min)
  F->>A: POST /bookings/join/:token (each)
  A-->>O: confirmed when members ≥ room minimum (default 3)
  Note over A: Not enough members in time → expired
  O->>St: show pass QR (BK- code)
  St->>A: GET /admin/checkin/:code
  St->>A: POST /admin/checkin/:code { headcount }
  A-->>St: checked_in (headcount between minimum and capacity, start −10 min … end)
```

### 2.6 Admin and staff

```mermaid
flowchart LR
  AD(["Admin<br/>ADMIN_EMAILS"]) --> SP["/admin/spaces<br/>buildings · hours · photos"]
  SP --> LB["Layout builder<br/>new space + mode + zones"]
  SP --> ED["Edit panel<br/>switch mode · zones · walk-in capacity · seats"]
  ED -. "live bookings" .-> NO(["409 · switch refused"])
  AD --> SF["/admin/staff<br/>grant / revoke staff"]
  SF --> ST(["Staff"])
  ST --> SC["/admin/scan<br/>group headcount check-in"]
  AD --> PO["Policies<br/>windows · caps · exam mode · points"]

  classDef focal fill:#FFF7ED,stroke:#C2410C,stroke-width:2px,color:#1C1917
  class ED focal
```

`syncCapacity` recomputes the space's capacity after every layout change: seats, plus walk-in capacities, or the typed capacity for a walk-in space without zones. A FIXED space must keep at least one seat.

---

## 3. Data model and state machines

### 3.1 Entity-relationship diagram

```mermaid
erDiagram
  USERS ||--o{ BOOKINGS : owns
  USERS ||--o{ BOOKING_PARTICIPANTS : joins
  BOOKINGS ||--o{ BOOKING_PARTICIPANTS : has
  BUILDINGS ||--o{ SPACES : contains
  BUILDINGS ||--o{ BUILDING_HOURS : "weekly hours"
  SPACES ||--o{ ZONES : "divided into"
  SPACES ||--o{ SEATS : has
  ZONES |o--o{ SEATS : groups
  SPACES ||--o{ BOOKINGS : "booked in"
  SEATS |o--o{ BOOKINGS : "fixed seat"
  ZONES |o--o{ BOOKINGS : "walk-in zone"

  USERS {
    int id PK
    text email UK "@mail.kmutt.ac.th"
    text name
    text password_hash "bcrypt"
    text role "student | staff | admin"
    timestamptz email_verified_at
  }
  BUILDINGS {
    text id PK
    text name UK
    float lat
    float lng
    text maintenance_note
  }
  SPACES {
    text id PK
    text building_id FK
    text category "library | coworking | meeting"
    text seating_mode "FIXED_SEAT | FREE_SEATING | HYBRID | null"
    int capacity "synced from layout"
    int min_group_size "meeting rooms"
    text_array amenities
    text_array rules
  }
  ZONES {
    int id PK
    text space_id FK
    text name
    text seating_mode "FIXED_SEAT | FREE_SEATING"
    int capacity "walk-in zones"
  }
  SEATS {
    int id PK
    text space_id FK
    int zone_id FK
    text label "A01"
    timestamptz retired_at
  }
  BOOKINGS {
    text id PK "BK-1A2B3C4D"
    int owner_id FK
    text space_id FK
    int seat_id FK "fixed seat"
    int zone_id FK "walk-in zone"
    date booking_date
    text slot "HH:00, 1 hour"
    text status
    text checkin_code UK
    timestamptz checked_in_at
    timestamptz break_until
    bool break_used
    timestamptz checked_out_at
    text end_reason "TIME_UP | CHECKED_OUT | NO_SHOW | OVERTIME_BREAK | ENDED_ON_BREAK"
    bool late_cancel
  }
  BOOKING_PARTICIPANTS {
    text booking_id PK
    int user_id PK
  }
  BUILDING_HOURS {
    text building_id PK
    int weekday PK
    text mode "open | 24h | closed"
  }
```

- **Credit log**: no separate table. `GET /api/bookings/credit` folds the user's finished bookings into the score and history (`end_reason`, `late_cancel`, `checked_in_at`), so the log can never drift from the bookings.
- **Other tables**:
  - `images`: photo bytes for buildings, spaces and zones.
  - `building_hour_overrides`: holidays, exam-week hours and maintenance.
  - `staff_emails`: staff granted in the app.
  - `app_settings`: the admin's policy values (one JSON value per key), read by `loadPolicy()`.
  - `settings_audit`: every policy change (key, old and new value, who, when).
  - `otp_verifications` and `otp_send_log`: email codes and their rate limits.
- **Integrity**:
  - `one_active_seat_booking` (unique `seat_id, date, slot` while active) blocks double-booking a seat.
  - CHECK constraints guard roles, statuses and seating modes.
  - `ON DELETE` rules keep booking history when seats are retired.

### 3.2 Booking status (database)

```mermaid
stateDiagram-v2
  [*] --> pending_group: meeting room booked
  [*] --> confirmed: seat / walk-in booked
  pending_group --> confirmed: group minimum joined
  pending_group --> expired: invite timed out
  confirmed --> checked_in: self check-in / staff headcount / back-to-back carry
  confirmed --> cancelled: owner cancels (late = −3)
  confirmed --> completed: NO_SHOW (+15 min)
  checked_in --> completed: TIME_UP · CHECKED_OUT · OVERTIME_BREAK · ENDED_ON_BREAK
  completed --> [*]
  cancelled --> [*]
  expired --> [*]
```

### 3.3 Seat / session state machine (real time)

This is what the pass card and seat monitor show for one seat in one hour. Each state maps onto the stored booking (status, `break_until`, `end_reason`).

```mermaid
stateDiagram-v2
  direction LR
  [*] --> AVAILABLE
  AVAILABLE --> RESERVED: booked (status confirmed)
  RESERVED --> AVAILABLE: cancelled
  RESERVED --> OCCUPIED: QR check-in
  RESERVED --> RELEASED: NO_SHOW · −10
  OCCUPIED --> ON_BREAK: Break 30/45 min
  ON_BREAK --> OCCUPIED: Resume
  ON_BREAK --> RELEASED: OVERTIME_BREAK · −5
  OCCUPIED --> COMPLETED: check-out / time up · +2
  ON_BREAK --> COMPLETED: check-out +2
  COMPLETED --> AVAILABLE: seat and slot free at once
  RELEASED --> AVAILABLE: seat free for others
```

| State | Stored as | Shown to the student |
|---|---|---|
| `AVAILABLE` | no holding booking for the seat and hour | Free tile on the seat map |
| `RESERVED` | `status = confirmed` | "จองแล้ว · รอเช็กอิน", countdown to the check-in deadline |
| `OCCUPIED` | `status = checked_in`, `break_until IS NULL` | "ใช้งานอยู่", time left in the hour |
| `ON_BREAK` | `status = checked_in`, `break_until` set | "พักชั่วคราว", countdown to `break_until`; if the hour ends during the Break: `ENDED_ON_BREAK`, 0 points |
| `COMPLETED` | `status = completed`, `end_reason` `TIME_UP` / `CHECKED_OUT` / `ENDED_ON_BREAK` | "เช็กเอาต์แล้ว" or "ใช้งานครบเวลา" |
| `RELEASED` | `status = completed`, `end_reason` `NO_SHOW` / `OVERTIME_BREAK` | Penalty notice, seat freed |

---

## 4. Reference

### 4.1 Features

| Area | Feature | Where |
|---|---|---|
| Access | Email OTP sign-up and password reset (10 min, 5 tries, 60 s resend, per-email and per-IP hourly caps), 7-day session | `src/routes/otp.js`, `src/services/otp.js`, `client/src/pages/RegisterPage.jsx` |
| Discovery | Live density by building, GPS distance, Google Map or SVG plan, search, facility filters, capacity meter | `HomePage.jsx`, `BookPage.jsx`, `VenuePhotoCard.jsx` |
| Booking | Continuous time picker (dial, hourly list, presets), multi-hour with rollback, 7 days ahead | `InteractiveTimePicker.tsx`, `BookingDrawer.jsx` |
| Seating modes | Fixed seat, walk-in (whole space or zones), hybrid | `shared/seatingModes.js`, `src/services/rules.js`, `src/services/spaceLayout.js` |
| Session | Pass QR, check-in window, Break and meal Break, Resume, check-out, back-to-back carry | `ActivePassCard.jsx`, `QRScannerModal.tsx`, `src/services/session.js` |
| Fairness | Credit score with tiers, late-cancel rule, admin on/off switch | `src/services/credit.js`, `CreditScoreCard.jsx` |
| Groups | Meeting-room invites by QR or link, staff headcount check-in | `QRInvite.jsx`, `JoinGroupPage.jsx`, `ScanCheckinPage.jsx` |
| Admin | Buildings, weekly hours and overrides, maintenance switch, map pins, photos, facilities and rules, layout builder, mode switching, zones, seats, staff access | `ManageSpacesPage.jsx`, `components/admin/*`, `src/routes/admin.js` |
| Staff monitoring | Live floor monitor (seat states and walk-in counts for the current hour), Patrol queue of seats the system released with a "checked and clear" action, 7/30-day analytics from bookings | `StaffWorkspacePages.jsx`, `src/services/floor.js`, `src/services/analytics.js` |
| Prototype | Policy form fields other than the credit switch (not saved, labelled on screen) | `StaffWorkspacePages.jsx`, `client/src/services/policy.js` |

### 4.2 Booking policies and credit rules

| Rule | Value | Enforced in |
|---|---|---|
| Slot length | 1 hour, on the hour, inside the building's hours for that date | `shared/hours.js`, `validateOpeningHours` |
| Advance window | Today … +`booking_window_days` (default 7; exam mode can shorten it) | `validateDateAndSlot` |
| Hours per person per day | `max_hours_per_day` (default 0 = no limit; exam mode can tighten it). Admins exempt. | `enforceDailyCap` |
| One place per person per hour | Any space | `userHasBookingInSlot` |
| Last moment to book an hour | Seats and walk-in: start + check-in window (default 15 min). Meeting rooms: end of hour. | `bookableUntil`, `validateStillBookable` |
| Check-in window | Start −10 min … start + `checkin_window_min` (default 15) (self); start −10 min … end (staff, meeting rooms) | `POST /bookings/:id/checkin`, `validateStaffCheckin` |
| Break | Once per hour, `break_min` (default 30); `meal_break_min` (default 45) if started 11:30–13:30 or 17:00–19:00 | `loadPolicy().session`, `startBreak` |
| Check-out | Any time while checked in; no penalty; seat and slot free at once | `checkOut` |
| Group minimum | Per room, or the admin's `default_group_min` (default 3, never above the room's capacity); the group has until 15 min after the hour starts (`INVITE_TTL_MINUTES`) | `groupMinimum`, `inviteDeadline` |
| Credit start / cap | 100 (range 0–100) | `CREDIT_POLICY` |
| `COMPLETED` (checked in, then `TIME_UP` or `CHECKED_OUT`) | +2 (default; all points are set in Policies) | `creditEvents` |
| `NO_SHOW` | −10 | sweep + `creditEvents` |
| `OVERTIME_BREAK` | −5 | sweep + `creditEvents` |
| Late cancel (< 30 min before start; free within 5 min of booking) | −3 | `POST /bookings/:id/cancel` |
| Tier: limited | Score < 70 → 1 booking per day, 1 hour. Admins exempt. | `enforceCredit` |
| Tier: suspended | Score < 40 → no booking for 7 days, then reset to 50 | `scoreFrom` |

### 4.3 Role matrix

| Capability | Student | Staff | Admin |
|---|:-:|:-:|:-:|
| Sign up / log in with `@mail.kmutt.ac.th` + OTP | ✓ | ✓ | ✓ |
| Browse spaces, density, map | ✓ | ✓ | ✓ |
| Book Fixed / Walk-in / Hybrid, multi-hour | ✓ | ✓ | ✓ |
| Self check-in, Break, Resume, check-out | ✓ | ✓ | ✓ |
| Book meeting rooms, invite and join groups | ✓ | ✓ | ✓ |
| `/admin/scan` group headcount check-in |  | ✓ | ✓ |
| Floor monitor, patrol, analytics |  | ✓ | ✓ |
| `/admin/spaces`: buildings, hours, photos, spaces, modes, zones, seats |  |  | ✓ |
| `/admin/staff`: grant and revoke staff |  |  | ✓ |
| Policies: every booking rule and the credit switch, with history |  |  | ✓ |
| How the role is granted | default | `/admin/staff` or `STAFF_EMAILS` | `ADMIN_EMAILS` (applied at sign-in) |

The server checks the role on every admin request (`staffOnly`, `adminOnly`). Hiding a menu item is never the only protection.

### 4.4 REST API

All routes are under `/api`. Everything except `auth/*` (other than `me` and `features`), `health` and `images` needs a session.

**Auth and account**

| Method | Path | Body / query | Notes |
|---|---|---|---|
| GET | `/health` | | `{ ok: true }` |
| POST | `/auth/register/request` | `{ name, email, password }` | Sends the OTP; the same answer is returned whether or not the account exists |
| POST | `/auth/register/verify` | `{ email, code }` | 201 + session |
| POST | `/auth/login` | `{ email, password }` | |
| POST | `/auth/password/forgot` | `{ email }` | Uniform answer |
| POST | `/auth/password/reset` | `{ email, code, password }` | Signs in |
| POST | `/auth/logout` | | |
| GET | `/auth/me` | | Current user and role (401 if signed out) |
| GET | `/auth/features` | | `{ features: { creditScore, policy } }`: the live policy the client renders with |

**Spaces and bookings**

| Method | Path | Body / query | Notes |
|---|---|---|---|
| GET | `/spaces` | | Spaces with `seatingMode`, `seats`, `zones`, `walkInZones`, `capacity`, density |
| GET | `/spaces/:id` | | One space |
| GET | `/spaces/:id/availability` | `?date=YYYY-MM-DD` | `{ day, slots: [{ slot, past, remaining, takenSeats?, zones? }] }` |
| GET | `/bookings` | | The user's bookings (owned + joined) |
| POST | `/bookings` | `{ spaceId, date, slot, seatId?, zoneId? }` | One hour. `seatId` for FIXED/HYBRID seats, `zoneId` for walk-in zones |
| GET | `/bookings/:id` | | |
| POST | `/bookings/:id/cancel` | | Owner only; late cancel flagged |
| POST | `/bookings/:id/checkin` | | Self check-in (not meeting rooms) |
| POST | `/bookings/:id/break` | | Start the one Break |
| POST | `/bookings/:id/resume` | | End the Break early |
| POST | `/bookings/:id/checkout` | | End the hour early, no penalty |
| GET | `/bookings/credit` | | `{ credit: { score, tier, suspendedUntil, history[] } }` |
| GET | `/bookings/invite/:token` | | Preview a group invite |
| POST | `/bookings/join/:token` | | Join a group booking |
| GET | `/images/:id` | | Public, cached for a year |

**Staff**

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/admin/checkin/:code` | | Look up by check-in code or `BK-` id; returns limits and window |
| POST | `/admin/checkin/:code` | `{ headcount }` | Group check-in |
| GET | `/admin/floor/:spaceId` | | Sweeps, then seat states (available, reserved, occupied, break, alert) and walk-in zone counts for the current hour |
| GET | `/admin/floor` | | The same for every reading / co-working space (Patrol queue) |
| POST / DELETE | `/admin/floor/cleared/:bookingId` | | A seat the system released (no-show, Break overrun) was checked and is clear / undo |
| GET | `/admin/analytics?days=7\|30` | | No-show and Break-overrun rates, average session, seats released today, space × hour density |

**Admin**

| Method | Path | Body | Notes |
|---|---|---|---|
| GET / PUT | `/admin/settings` | `{ settings: { key: value, … } }` | Returns `{ settings, audit }`. Each value is range-checked; unchanged keys are skipped; every change is logged |
| GET / POST | `/admin/staff` | `{ email }` | List and grant staff |
| DELETE | `/admin/staff/:email` | | Revoke |
| GET | `/admin/catalog` | | Buildings, spaces (`seatingMode`), zones (`seatingMode`, `capacity`), seats |
| POST / PATCH / DELETE | `/admin/buildings[/:id]` | name, location, … | |
| PUT | `/admin/buildings/:id/hours` | weekly schedule | `POST …/hours/impact` previews the bookings affected; `GET …/booking-load` |
| PUT / DELETE | `/admin/buildings/:id/overrides/:date` | custom, closed or extended hours | |
| POST | `/admin/buildings/maintenance` | | Maintenance switch |
| POST | `/admin/spaces` | `{ name, buildingId, floor, seatingMode, capacity?, zones?: [{ name, seatingMode, capacity \| seats }], seats? }` | One-call layout; capacity synced |
| PATCH | `/admin/spaces/:id` | any space field, `seatingMode`, `capacity` | Mode switch → 409 while bookings are live |
| DELETE | `/admin/spaces/:id` | | |
| POST | `/admin/spaces/:id/zones` | `{ name, seatingMode, capacity? }` | Walk-in zones need a non-FIXED space |
| PATCH / DELETE | `/admin/zones/:id` | `{ name, seatingMode, capacity }` | 409 while the zone has live bookings |
| POST | `/admin/spaces/:id/seats` | `{ prefix, start, count, zoneId? }` or `{ labels }` | Fixed or hybrid spaces only |
| PATCH / DELETE | `/admin/seats/:id` | `{ label, zoneId }` | A FIXED space keeps at least 1 seat |
| PUT / DELETE | `/admin/{buildings\|spaces\|zones}/:id/image` | raw JPG/PNG/WebP | Checked by content |

### 4.5 Verification

- `npm test` runs these Node test suites: booking rules, seating modes, seat sessions, server session actions, credit, hours, OTP, mailer, RBAC, slot ranges, staff and options. They use in-memory PGlite, so no server is needed.
- `npm run typecheck`, `npm run lint` and `npm run build` cover the client.
- The release was also checked end to end against a local PGlite database with a shifted server clock:
  - Sign-up by OTP.
  - Creating and editing all three seating modes, through the API and the admin UI.
  - Booking each mode in the drawer, including multi-hour ranges.
  - Check-in through the scanner, with the camera stopping afterwards.
  - Break, resume, check-out and immediate re-booking.
  - No-show, overtime-break and meal-break timing, and the credit deltas.
  - Granting staff and checking in a group by headcount.
  - A responsive sweep at 1280 and 360 px in both themes.
