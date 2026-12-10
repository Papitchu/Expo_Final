# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

**Desktop-first website** (designed at 1280–1440px), adapting to tablet (768–1279px) and phone (< 768px). Two portals that never share a screen:

- **Student website** — top navigation with three pages: **หน้าหลัก `/`**, **จองที่นั่ง `/book`**, **การจองของฉัน `/my-bookings`**. On phones the same three pages move to a bottom tab bar.
- **Staff / Admin workspace `/admin`** — desktop and tablet, left rail: Live Floor Monitor, Patrol, Policies, Analytics.

No native wrapper.

## Users

- **Students and staff:** plan and book from a laptop at home or in class, and check crowding or their pass on a phone while walking across Bang Mod.
- **Library / space staff:** watch live floors at the counter, patrol with a tablet to release hogged or no-show seats, set fair-use policies, read usage statistics.

## Product Purpose

Seatsense (seat.kmutt) shows how crowded KMUTT study spaces are, lets students book the *right* seat (power outlet, window, desk type, quiet level) or a group room, and makes sure booked seats are actually used. Check-in windows, a Break Pass and a transparent credit score stop seat hogging; staff get live floor monitoring and one-tap seat release.

Stage: shown first as an **expo final project**, with a realistic path to **real campus use**. No demo-only shortcuts that would block a rollout.

Success: a student finds a space with room and books a fitting seat in under 30 seconds; no-show and hogging rates fall; staff resolve a hogged seat in one tap.

## Positioning

Campus crowding first, then seat-level, attribute-first, fair-use booking. The homepage answers "where is there room right now?" on a campus map; booking lets students pick a seat by what it offers; rules and penalties are visible before they apply.

## Operating Context

- KMUTT Bang Mod campus; spaces grouped by building and floor (หอสมุด, อาคารเรียนรวม 2, อาคาร Learning Exchange, อาคารกิจกรรมนักศึกษา, …).
- Bookings are 1-hour slots, 08:00–20:00 Asia/Bangkok, up to 7 days ahead.
- Staff patrol floors with tablets; desktop monitoring at the service counter.
- Exam season changes demand and policy.

## Capabilities and Constraints

### Built today (preserve these)

- Login with `@mail.kmutt.ac.th` email + password (auto-signup on first login); 7-day httpOnly session cookie.
- Live density = active users in the current slot ÷ capacity, refreshed every 20 s; nearest space from `navigator.geolocation` with a manual building fallback.
- Booking rules enforced on the server and in the database: library 1 person per seat per slot (partial unique index); co-working up to capacity; meeting room whole room, minimum 3 people, joined via QR / invite link that expires in 15 minutes; one booking per user per slot.
- My Bookings: upcoming / history, check-in, cancel.
- Stack: React 19 + Vite + React Router (`client/`, Tailwind CSS v4), Express 5 + PostgreSQL (`src/`), Vercel. Design tokens live in a Tailwind v4 `@theme` block (`client/src/styles/app.css`, documented in `DESIGN.md`).

### Page scope (decided 2026-11-29)

Each page does one job. Related jobs are reached through **cross-link cards (`<CrossLinkCard>`) and banners (`<CrossLinkBanner>`)** at the end of the page, never by stacking those features onto the page.

1. **หน้าหลัก `/` — Campus Density Map**
   - `<CampusMapHero>`: interactive Bang Mod map with crowd pins per building. Pin and building list are synced both ways (select a pin → its row highlights; select a row → its pin highlights). Google Maps JS API when `VITE_GOOGLE_MAPS_API_KEY` exists; otherwise an SVG fallback campus plan with the same pins and sync, labelled as a schematic.
   - `<VenuePreviewStrip>`: the 3–4 venues with the most room right now, compact rows with photo thumbnail, crowd label and a "จอง" link.
   - Three `<CrossLinkCard>`s at the bottom: *ดูพื้นที่อ่านหนังสือทั้งหมดพร้อมรูป →* (`/book`), *จัดการการจองและ QR เช็กอิน →* (`/my-bookings`), *จองห้องประชุมกลุ่ม (3 คนขึ้นไป) →* (`/book?type=meeting`).
2. **จองที่นั่ง `/book` — Search & Venue Booking**
   - Search + filter chips (type: ห้องสมุด / Co-working / ห้องประชุมกลุ่ม; amenities). `?type=meeting` preselects group rooms.
   - `<VenuePhotoCard>` grid (2 columns desktop, 1 on phone): large photo, name, building/floor, crowd label, amenity icons, primary "เลือกที่นั่ง".
   - Choosing a venue opens `<BookingDrawer>` (right drawer on desktop/tablet, full-screen sheet on phone) with a 3-step flow and step indicator: **1 วันและเวลา → 2 ชั้นและโซน → 3 ผังที่นั่ง 2D**. Step 3 is attribute-first (outlet, window, desk type chips) and seats carry full IDs like `LIB-F3-S12`. The rules callout sits directly above "ยืนยันการจอง".
   - `<CrossLinkBanner>`: current credit score (link to `/my-bookings`) and live crowd map (link to `/`).
3. **การจองของฉัน `/my-bookings` — Active Pass**
   - `<ActivePassCard>`: check-in QR, **15-minute check-in countdown** from slot start (no check-in → no-show, seat released, penalty), then **Break Pass (45 min, once per booking)** and **early check-out** (no penalty). Break Pass is shown as a toggle-style control in the brief; implemented as a start/end action pair so "off" always means "I'm back".
   - `<CreditScoreCard>`: score out of 100, the three thresholds, and the penalty/recovery history (collapsed).
   - Upcoming / history list.
   - Two `<CrossLinkCard>`s: *จองรอบถัดไป →* (`/book`), *ดูแผนที่ความหนาแน่น →* (`/`).
4. **Staff / Admin `/admin`** — role-gated (`users.role = 'staff' | 'admin'`): Live Floor Monitor (5 seat states, counter strip, alert queue), Patrol (tablet, alerts first, one tap + 5 s undo), Policies (quota, grace period, Break Pass length, penalties, exam-season mode, before/after summary, audit log), Analytics (zone × hour heatmap with values in cells, no-show and break-overrun rates; labelled sample data).

### Credit score and penalty rules

Proposed defaults for the expo, configurable in `/admin/policies`, **not yet validated with KMUTT**:

| Event | Points |
|---|---|
| No-show (not checked in within 15 min) | −10 |
| Break Pass overrun (not back in 45 min) | −5 |
| Hogging flagged and released by staff | −15 |
| Late cancellation (< 30 min before slot) | −3 |
| Completed booking with check-in | +2 (up to 100) |

Thresholds: ≥ 70 normal; 40–69 limited to 1 booking per day; < 40 booking suspended 7 days, then reset to 50.

### Constraints

- **Lightweight by mandate:** no heavy 3D, no `backdrop-filter` blur, no continuous animation. SVG maps, CSS transitions ≤ 200 ms, respect `prefers-reduced-motion`. Photos lazy-loaded, sized, with a fallback.
- Booking, check-in, break, release and penalty rules live on the server; timed events run as server jobs. Countdowns are display-only and re-sync with server time.
- No overlapping elements at any viewport: every layout is checked at 1440, 768 and 375 px.

### Still open

- Penalty numbers and thresholds need KMUTT library sign-off.
- Real photos of each space (see Evidence). Check-in method decided for groups: staff scan the booking QR and count heads; solo bookings still self check-in.
- Seat attribute data for real floors; Google Maps billing and quota; which KMUTT staff get `staff` / `admin`; SSO vs. password login.
- Check-in window mismatch: this brief says check in within 15 min of slot start; the server (`src/dates.js`) accepts check-in from 10 min before until the slot ends and has no no-show penalty yet. The UI shows the 15-min policy timer, and every penalty figure carries a pilot note ("ช่วงทดลอง ยังไม่หักคะแนนจริง", `POLICY.enforced = false` in `client/src/services/demo.js`) until the server enforces it.

## Brand Commitments

- Name: **Seatsense**, wordmark `seat.kmutt`, "S" brand mark. Thai-first (`lang="th"`), English where students use it (Break Pass, Check-in, Co-working, QR).
- Voice: short, plain, friendly Thai. Penalties stated factually, never shamingly.

### Visual system (revised 2026-12-06)

The earlier "Clownfish" editorial system (cream canvas, 1px black borders) is retired. **The design guide is the source of truth** (`DESIGN.md` is its map; full text in `.impeccable/design-full.md`) for color, type, elevation, components and page blueprints. In short:

- Modern campus SaaS look: warm-stone light/dark surfaces, soft shadows, 16px rounded cards, Plus Jakarta Sans + IBM Plex Sans Thai.
- **KMUTT Orange** `#F37021` for the brand mark and accents only; CTA fill `#C2410C` with white text (5.2:1), dark mode `#FB923C` with near-black text.
- Crowd levels are green → yellow → red (circle / half circle / diamond + Thai label + %), so "busy" never reads as the orange CTA.
- Seat states keep shape/icon + printed seat ID (`LIB-F2-A07`); students see available / selected / unavailable, staff see all five.

### Layout and IA rules

- One dominant element per section; max content width 1240px; ≥ 64px between sections on desktop, ≥ 32px on phone.
- At most one card strip per page (cross-links). Everything else is a list, a single feature block, or a photo grid. Cards never nest.
- Focus ring 2px, 2px offset. Tap targets ≥ 44 × 44px on touch layouts.
- Drawers and sheets overlay content with a scrim; nothing else overlaps.
- Component names: `<CampusMapHero>`, `<VenuePreviewStrip>`, `<VenuePhotoCard>`, `<BookingDrawer>`, `<SeatMap>`, `<ActivePassCard>`, `<CreditScoreCard>`, `<CrossLinkCard>`, `<CrossLinkBanner>`, `AdminLayout` (rail), Floor Monitor, alert queue.
- Built in `client/` (2026-12-06). Credit score, Break Pass / early check-out, seat attributes and the Floor Monitor / Patrol / Policies / Analytics pages run on labelled client-side sample data (`client/src/services/demo.js`, `client/src/utils/seats.js`) until the server has those routes.
- Added 2026-12-08, server-backed: roles (`users.role`, `ADMIN_EMAILS` / `STAFF_EMAILS`), `/admin/spaces` (CRUD for buildings, reading areas, zones, seats; reference photos stored in Postgres), real zones in the booking drawer, building/area/zone photos shown before confirming, `/admin/scan` (staff scan a booking's QR and verify the headcount; meeting rooms can no longer self check-in). Login is KMUTT email only; the Google / Microsoft / ModLink buttons were removed. One logo file (`client/public/logo.svg`) everywhere.

## Evidence on Hand

- Sample spaces and seats in `scripts/seed-data.js`. **Samples, not verified real rooms**; seat attributes do not exist in the data yet.
- **No real photos exist yet.** Admins upload them in `/admin/spaces`; until then venue cards use illustrated placeholders labelled "ภาพประกอบ" and the booking drawer shows no photo block.
- Booking-rule tests: `tests/rules.test.js`. No usage statistics, pilot results or KMUTT endorsement; analytics must be labelled sample data.

## Product Principles

1. **Answer "is there room?" first.** The campus map is the front door.
2. **Pick by what the seat offers.** Attributes before seat numbers.
3. **One job per page, linked well.** Cross-link cards, not crowded pages.
4. **Fair and predictable.** Every timer and penalty is visible before it happens.
5. **Staff act in one tap.** Alerts surface themselves; release is one tap with undo.
6. **Demo-honest, rollout-ready.** No fake data or photos presented as real.

## Accessibility & Inclusion

- WCAG 2.1 AA for all text in both themes (ratios above).
- Crowd level and seat status never by color alone: shape + label + percentage / seat ID; legends on every map; a list equivalent for every map.
- Countdowns announce at 5 min, 1 min and expiry via one `role="status"` region.
- Location access optional; manual building picker stays a full alternative.
- Visible focus for keyboard users; drawers trap focus and close on Escape.
