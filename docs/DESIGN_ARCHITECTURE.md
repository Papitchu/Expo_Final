# Seatsense — where the web design lives in React

A map from every visual piece of the app to the file that draws it. Read this when you want to change how something looks.
- [DESIGN.md](../DESIGN.md) (map) and [the full design guide](../.impeccable/design-full.md) say what the design should be.
- [PRODUCT.md](../PRODUCT.md) says why.
- This file says where the code is.

Stack: React 19 + Vite 8 + React Router 7 + Tailwind CSS v4 (CSS-first config, no `tailwind.config.js`), lucide-react icons, qrcode.react. All frontend code is in `client/`. Vite runs from `client/` and builds into the root `public/`.

---

## 1. Design system & global styling

| What | Where | Notes |
|---|---|---|
| **All design tokens** (colours, fonts, type scale, radii, shadows, spacing) | `client/src/styles/app.css` → `@theme { … }` | Tailwind v4 turns each `--color-*`, `--radius-*` and `--shadow-*` into a utility, e.g. `--color-primary` → `bg-primary` / `text-primary`. To change a colour everywhere, edit it here. |
| **Dark theme** | `client/src/styles/app.css` → `[data-theme="dark"] { … }` | Overrides the same variables. The `dark:` variant targets `<html data-theme="dark">`. |
| Theme picked before first paint | `client/index.html` (inline script, `localStorage` key `seatsense-theme`) | Prevents a light flash in dark mode. Toggled by `client/src/hooks/useTheme.js` from the account menu (`components/UserMenu.jsx`). |
| **Fonts** | `client/index.html` (Google Fonts `<link>`) + `--font-sans` / `--font-mono` in `app.css` | **IBM Plex Sans** (Latin) + **IBM Plex Sans Thai** + **IBM Plex Mono** (seat and booking IDs only). *Plus Jakarta Sans was used until the 2026-12-06 polish pass; the critique flagged it as an overused default.* |
| Global base styles | `app.css` → `@layer base` | Body colour and font, focus ring (`:focus-visible` = 2px `ring`), `.tabular` digits. |
| Shared CSS classes | `app.css` → `@layer components` | `.card` (shadow in light, outline in dark), `.no-scrollbar`, `.hatch` (striped "unavailable" fill). |
| Motion | `app.css` keyframes `sheet-in`, `drawer-in`, `fade-in`, `toast-in` + `prefers-reduced-motion` reset | Transitions are 150–200 ms. |
| Button styling | `client/src/components/buttonClass.js` | Variants `primary`, `secondary`, `ghost`, `danger`, `danger-ghost`. Used by `<Button>`, `<LinkButton>` and plain links. |
| UI primitives | `client/src/components/ui.jsx` | `Button`, `LinkButton`, `Card`, `PageHeader`, `SectionTitle`, `Chip`, `Segmented`, `Badge`, `Callout`, `ErrorState`, `EmptyState`, `Skeleton`, `DetailList`. |

### Key colours (from `app.css`)

| Token | Light | Dark | Use |
|---|---|---|---|
| `--color-brand` | `#F37021` KMUTT Orange | same | Decoration only: logo mark, active tab bar, countdown ring. Never text on white (2.9:1). |
| `--color-primary` | `#C2410C` | `#FB923C` | Filled CTA background (white text 5.2:1; dark mode uses ink text). |
| `--color-primary-ink` | `#C2410C` | `#FB923C` | Orange links and text. |
| `--color-primary-soft` / `-soft-ink` | `#FFF7ED` / `#9A3412` | `#2A1A10` / `#FDBA74` | Selected chips, active nav, rules callout. |
| Neutrals `canvas → ink` | warm stone `#FAFAF9 … #1C1917` | `#0C0A09 … #F5F5F4` | Backgrounds, borders, text. |
| `--color-crowd-low / moderate / high` | `#22C55E` / `#FBBF24` / `#EF4444` | same | Crowd glyph fills and meters. |
| `--color-heat-0…4` (+ `-ink`) | `#FFF7ED → #7C2D12` | `#292524 → #FDBA74` | Admin analytics heatmap. |

### Occupancy thresholds (crowd levels)

The code is the source of truth: **`client/src/utils/density.js` → `crowdLevel()`**

| Level | Rule in code | Label | Glyph |
|---|---|---|---|
| low | `< 50%` | ว่าง | circle |
| moderate | `50 – 79%` | ปานกลาง | half-filled circle |
| high | `≥ 80%` | หนาแน่น (100% = เต็ม) | diamond |

> To move the thresholds (e.g. to 40% / 75%), change the two numbers in `crowdLevel()` and the legend text in `CrowdBadge.jsx` → `CrowdLegend`. Then update DESIGN.md §2.3 and `docs/figma-handoff/figma-tokens.json` → `occupancy`. Nothing else hard-codes them.

Glyph shapes are drawn as SVG strings in `client/src/utils/crowdGlyph.js`, so the same markup works in React and inside Google Maps markers.

---

## 2. Pages & routes

Routes are declared in **`client/src/App.jsx`**. Every route except `/login` and `/onboarding` sits behind `components/ProtectedRoute.jsx`, which redirects to `/login` without a session.

| URL | Page file | Shell (layout) |
|---|---|---|
| `/` | `client/src/pages/HomePage.jsx` | `components/AppLayout.jsx` |
| `/book` (`?type=`, `?q=`, `?space=<id>` opens the drawer) | `client/src/pages/BookPage.jsx` | `AppLayout.jsx` |
| `/my-bookings` | `client/src/pages/MyBookingsPage.jsx` | `AppLayout.jsx` |
| `/bookings/:id` | `client/src/pages/BookingDetailPage.jsx` | `AppLayout.jsx` |
| `/join/:token` (meeting-room invite) | `client/src/pages/JoinGroupPage.jsx` | `AppLayout.jsx` |
| `/admin` (Live Floor Monitor) | `client/src/pages/admin/StaffWorkspacePages.jsx` → `FloorMonitorPage` | `components/AdminLayout.jsx` |
| `/admin/patrol` | `StaffWorkspacePages.jsx` → `PatrolPage` | `AdminLayout.jsx` |
| `/admin/policies` | `StaffWorkspacePages.jsx` → `PoliciesPage` | `AdminLayout.jsx` |
| `/admin/analytics` | `StaffWorkspacePages.jsx` → `AnalyticsPage` | `AdminLayout.jsx` |
| `/login`, `/onboarding` | `pages/LoginPage.jsx`, `pages/OnboardingPage.jsx` | none (full-screen) |
| `/spaces/:id`, `/spaces/:id/book` | redirect to `/book?space=:id` (`SpaceRedirect` in `App.jsx`) | — |

**Shells:**
- `AppLayout.jsx`: sticky top bar with pill nav, credit chip (≥ 1024 px) and account menu; footer; phone bottom tab bar. It also polls `/api/bookings` every 30 s and shares the result through `context/bookings.js` (`useMyBookings()`).
- `AdminLayout.jsx`: 240 px rail (≥ 1280), 76 px icon rail (768–1279), bottom bar on phones, live clock.

---

## 3. Core UI components & states

### Campus map & occupancy density (`/`)
| Piece | File | How to edit |
|---|---|---|
| Hero + map + synced building list | `components/CampusMapHero.jsx` | `CampusMapHero` (headline, totals, legend, list); `GoogleCampusMap` (live map + `pinMarkup()` HTML pins); `SchematicCampusMap` (SVG fallback plan); `NearestNote` (location / "nearest with room"). |
| Google Maps loader | `hooks/useGoogleMaps.js` | Reads `import.meta.env.VITE_GOOGLE_MAPS_API_KEY` (and optional `VITE_GOOGLE_MAPS_MAP_ID`) from `client/.env`. Status `off` (no key) / `loading` / `ready` / `error` (network, 10 s timeout, invalid key or referrer). Anything except `ready` shows the SVG plan, so the page never breaks. |
| Closed-hours state | `utils/time.js` → `isOpenAt()`, `nextOpenLabel()`; used in `HomePage.jsx`, `BookPage.jsx`, `BookingDrawer.jsx` | Outside 08:00–20:00 (server `SLOTS`): grey pins, "ปิดอยู่" pills, no % or meters. |
| Crowd badge / glyph / meter / legend | `components/CrowdBadge.jsx` | `CrowdBadge` pill ("ว่าง • 35%"), `CrowdGlyph`, `CrowdMeter` bar, `CrowdLegend`. |
| Building roll-up | `utils/density.js` → `groupByBuilding()` | Sums spaces into one pin per building. |
| "ว่างที่สุดตอนนี้" list | `components/VenuePreviewStrip.jsx` | Only the first row gets a filled "จอง". |
| Cross-link cards | `components/CrossLinkCard.jsx` | `CrossLinkCard`, `CrossLinkBanner`. |

### Booking (`/book`)
| Piece | File | Notes |
|---|---|---|
| Search, type tabs, amenity chips, sort, grid | `pages/BookPage.jsx` | Amenity filters in `utils/amenities.js`. |
| Venue card | `components/VenuePhotoCard.jsx` + illustration `components/VenueThumb.jsx` | `featured` = filled CTA (first card only); `closed` hides crowd data. |
| **BookingDrawer** (3 steps) | `components/BookingDrawer.jsx` | `DateTimeStep` (date strip + `InteractiveTimePicker` dial, hourly list and presets for a multi-hour range) → `ZoneStep` (zone radio cards with `CrowdBadge`; in Hybrid spaces grouped into fixed-seat and walk-in zones, with a `CapacityMeter`) → `SeatStep` (attribute chips + seat map, or a walk-in / meeting-room callout). Zone kinds come from `utils/seats.js` → `zonesFor()` and the space's seating mode (`shared/seatingModes.js`). The footer holds the rules callout (with pilot note), the summary line (date · time · zone + full seat ID in Plex Mono), the disabled-reason text and the confirm button. Calls `createBooking` → `POST /api/bookings` once per hour (`seatId` or `zoneId`) and cancels the hours already made if one fails. |
| Drawer container | `components/Drawer.jsx` | Right drawer ≥ 768, full-screen sheet on phones; focus trap, Esc, scroll lock. |
| Stepper | `components/Stepper.jsx` | Clickable completed steps. |
| Seat map & seat states | `components/SeatMap.jsx` | `STATE` table at the top = 7 seat looks (available, selected, unavailable, reserved, occupied, break, alert); `SeatTile`, `SeatLegend`, `SeatMap`. Seat IDs and attributes: `utils/seats.js` (`fullSeatId`, `seatAttributes`, `zonesFor`). |

### Active Pass & QR check-in (`/my-bookings`)
| Piece | File | Notes |
|---|---|---|
| Page layout (pass, upcoming/history tabs, credit) | `pages/MyBookingsPage.jsx` | `pickActive()` picks the soonest live booking. |
| **ActivePassCard** | `components/ActivePassCard.jsx` | `phaseOf()` decides the phase: `waiting` → `checkin` → `late` → `inuse` → `break` → `done` (+ `group` for meeting rooms). `Ring` = countdown ring in brand orange. One `role="status"` announcer at 5 min, 1 min and expiry. |
| QR check-in | `components/CheckinQR.jsx` (QR of the unguessable check-in code, `BK-` id printed below) + `components/QRScannerModal.tsx` | "เช็กอิน" or a scan of the seat/space QR (or the typed `BK-` code) calls `POST /api/bookings/:id/checkin`. Self check-in is accepted from 10 min before the hour until 15 min after it starts. The scanner stops all camera tracks on success and on close. |
| Break / Resume / check-out | `ActivePassCard.jsx` + `hooks/useSeatSessionLogic.ts` (countdowns, `SESSION_POLICY`) | Real API: `POST /api/bookings/:id/break`, `/resume`, `/checkout`. The server (`src/services/session.js`) decides every outcome; the client only displays it. |
| Meeting-room invite QR | `components/QRInvite.jsx` → `/join/:token` (`pages/JoinGroupPage.jsx`) | Real API (`/api/bookings/invite/:token`, `/join/:token`). |
| Credit score gauge | `components/CreditScoreCard.jsx` | Score, tier and history from `GET /api/bookings/credit` (computed from finished bookings). Labels and points in `services/policy.js` (`POLICY`, `TIER_TEXT`). |
| Booking detail + cancel | `pages/BookingDetailPage.jsx` + `components/ConfirmDialog.jsx` | The cancel dialog states the late-cancel penalty. |
| Status pills | `components/StatusBadge.jsx` | |

### Admin controls (`/admin`)
The space and staff tools (`ManageSpacesPage.jsx` with `components/admin/AdminSpaceConfig.tsx`, `ManageStaffPage.jsx`, `ScanCheckinPage.jsx`) use the real API. Of the four workspace screens in **`pages/admin/StaffWorkspacePages.jsx`**, all four use the real API: Floor, Patrol and Analytics read live bookings, and Policies saves every field through `PUT /api/admin/settings` and shows the change history from `settings_audit`.
| Piece | Where |
|---|---|
| Live policy (check-in window, Break, booking window, daily cap, exam mode, points) | `services/features.js` → `usePolicy()` / `currentPolicy()`, from `GET /api/auth/features`. `services/policy.js` → `POLICY` holds the defaults used until it loads. |
| Seat states for the current hour (available / reserved / occupied / break / alert) | `src/services/floor.js` → `seatState()`, `buildFloor()`; `GET /api/admin/floor[/:spaceId]` |
| Alert queue | `services/policy.js` → `alertsFrom()`, `ALERT_TEXT` |
| Clear flow (confirm → 5 s undo) for seats the system released | `StaffWorkspacePages.jsx` → `useClear()` + `components/ConfirmDialog.jsx` + `components/UndoToast.jsx`; `POST`/`DELETE /api/admin/floor/cleared/:bookingId` |
| Live Floor Monitor | `FloorMonitorPage` (counter strip, `SeatTile` grid, walk-in zone counts, alert queue `AlertItem`) |
| Patrol | `PatrolPage` (grouped by building · floor, sticky headers) |
| Policies form + change history | `PoliciesPage` (`SECTIONS` → `NumberField`, before/after card, history from `GET /api/admin/settings` → `audit`) |
| Analytics heatmap + rate cards | `AnalyticsPage` (`HEAT` classes → `--color-heat-*`); `src/services/analytics.js` → `computeAnalytics()`; `GET /api/admin/analytics?days=7\|30` |

---

## 4. Quick "how do I…"

- **Change the orange CTA colour:** set `--color-primary` / `--color-primary-hover` in `app.css`, for both light and dark.
- **Change a font:** update the Google Fonts `<link>` in `client/index.html` and `--font-sans` in `app.css`.
- **Rename a label or Thai copy:** search the Thai string in `client/src`. Copy lives inside the components, with no i18n layer.
- **Add a seat state:** add it to `STATE` in `SeatMap.jsx`, give it a label in `services/policy.js → SEAT_STATES`, and add a legend entry.
- **Turn penalties on or off, or change a rule's number:** `/admin/policies` (saved in `app_settings`, logged in `settings_audit`). To add a new setting, add it to `SETTING_SPECS` in `src/services/settings.js`, map it in `policyFrom()` / `publicPolicy()`, then add a field to `SECTIONS` in `PoliciesPage`.
- **Use the live Google map:** put a key in `client/.env` (`VITE_GOOGLE_MAPS_API_KEY=…`, template in `client/.env.example`) and restart `npm run dev`. Without a key, the SVG plan is used.
