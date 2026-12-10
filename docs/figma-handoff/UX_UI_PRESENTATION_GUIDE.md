# Seatsense (seat.kmutt): UX/UI presentation & Figma guide

Use this file to present the design, import it into Figma, and carry Figma edits back into the React app.

| File | What it is |
|---|---|
| `figma-tokens.json` | Design tokens for the **Tokens Studio** plugin: sets `core` / `light` / `dark`, two themes |
| `figma-screens-artboard.html` | 18 high-fidelity frames (desktop 1440, mobile 390), plus a components & states sheet, for **html.to.design** |
| `generate_artboard.py` | Regenerates the artboard: `python3 docs/figma-handoff/generate_artboard.py docs/figma-handoff/figma-screens-artboard.html` |
| `../DESIGN_ARCHITECTURE.md` | Where every visual piece lives in `client/src` |
| `../../DESIGN.md` / `../../PRODUCT.md` | Design rules and product decisions |

> The artboard mirrors the app as of 2026-12-06, in the light theme with sample data. The React code in `client/src` is the source of truth; the artboard is a snapshot of it.

---

## 1. The product in one minute

**Problem.** KMUTT students walk between buildings to find a free seat. Seats get "reserved" with a bag and then sit empty, and nobody knows the rules until they are penalised.

**Promise.** *"หาที่นั่งที่ใช่ ในเวลาไม่ถึง 30 วินาที"* (find the right seat in under 30 seconds):
1. See where there is room right now, on a campus map.
2. Pick a seat by what it offers (outlet, window, solo or group desk).
3. Hold it fairly: QR check-in, Break Pass and a visible credit score.

**Users**

| Persona | Context | Primary job |
|---|---|---|
| Student on the move | Phone, one hand, walking between classes | "Where is there room near me *now*?" → book in 3 steps |
| Student planning ahead | Laptop, evening | Book tomorrow's slot, pick a window seat with an outlet |
| Group organiser | Phone | Lock a meeting room, invite 2+ friends by QR |
| Library staff | Tablet, walking the floor | Release seats that are held but empty, without being unfair |

**Design principles** (from DESIGN.md §1): answer first; never colour alone; fair and predictable; one accent, used on purpose; Thai-first; demo-honest.

---

## 2. Information architecture

```
seat.kmutt
├── /login · /onboarding                 (public)
├── Student shell (AppLayout: top bar ≥768 / bottom tab bar <768)
│   ├── /             หน้าหลัก        Campus crowd map + building list + "ว่างที่สุดตอนนี้"
│   ├── /book         จองที่นั่ง       Search · filters · venue grid → BookingDrawer (?space=id)
│   │                                   └─ Step 1 วันและเวลา → Step 2 ชั้นและโซน → Step 3 เลือกที่นั่ง → ยืนยัน
│   ├── /my-bookings  การจองของฉัน    Active Pass (QR + countdown) · upcoming/history · credit score
│   ├── /bookings/:id                  Booking detail · cancel (confirm dialog)
│   └── /join/:token                   Meeting-room invite
└── Staff shell (AdminLayout: rail ≥768 / bottom bar <768)
    ├── /admin            Live Floor Monitor
    ├── /admin/patrol     Patrol (tablet)
    ├── /admin/policies   Policies
    └── /admin/analytics  Analytics
```

Three student tabs, always visible, each answering one question: **where** (/) → **book** (/book) → **my seat** (/my-bookings). Pages cross-link at the bottom so there are no dead ends.

---

## 3. Key user flows (narrate these with the artboard)

### Flow A: "Find room now and book" (frames 1, 3, 4, 4b)
1. **`/` Landing.** The hero asks *"ตอนนี้ที่ไหนยังว่าง?"*. The map pins show glyph + label + % per building. The list is synced with the map, and *"ใกล้คุณและยังมีที่ว่าง"* gives a one-tap answer.
2. Tap a building → *"ดูพื้นที่ใน หอสมุด →"* → `/book?q=หอสมุด`.
3. **`/book`.** Filter by type and amenities. Cards show crowd, free seats and amenities. Only the best match has a filled **จองที่นี่**.
4. **BookingDrawer, step 1:** a 7-day strip plus 1-hour slots with seats remaining; past or full slots are hatched.
5. **Step 2:** zones with a crowd badge for *that slot*.
6. **Step 3:** attribute chips filter the seat map. Seats always show their printed ID. The footer shows the summary and the **full seat ID `LIB-F2-A04`**. The rules callout sits directly above **ยืนยันการจอง**.
7. Redirect to `/my-bookings` with a success flash.

### Flow B: "Check in and keep my seat" (frame 5)
- **Active Pass** phases: `waiting` → `checkin` (ring counts down 15 min) → `inuse` → `break` (Break Pass, 45 min, once) → `done`.
- Show the QR (`seatsense:checkin:<bookingId>`) at the counter, or tap **เช็กอิน** (`POST /api/bookings/:id/checkin`).
- A screen-reader announcement fires at 5 min, 1 min and expiry.

### Flow C: "Group room" (component sheet + `/join/:token`)
Lock the room, then share the invite QR. Friends scan within 15 min, or the room is released.

### Flow D: "Staff patrol" (frame 6)
- **Floor Monitor** shows a 5-state seat map, an alert queue, and KPI counters.
- **Patrol** lists only seats past a policy limit, grouped by building · floor.
- Release flow: **ปล่อยที่นั่ง** → presence check dialog (*"ยืนยันว่าคุณอยู่ที่ที่นั่ง LIB-F2-A12 และไม่มีผู้ใช้งานอยู่จริง"*, which states the student penalty) → 5 s undo toast.

### Edge states worth showing (frames 2, 7)
- **Closed hours** (outside 08:00–20:00): no live %, grey pins, "ปิดอยู่ · เปิด 08:00 น.", link to book ahead.
- **Empty, error and loading:** each has one sentence and one action. Skeletons match the final layout.
- **Pilot honesty:** every penalty carries *"ช่วงทดลอง ยังไม่หักคะแนนจริง"*, and sample data is tagged *ข้อมูลตัวอย่าง*.

---

## 4. Usability improvements from the critique → polish pass

Baseline critique (Nielsen, 2 independent reviews): **26/40**. Snapshot saved in `.impeccable/critique/`.

| Heuristic | Problem found | What changed | Where |
|---|---|---|---|
| 1 Visibility of status | At night every building read "ว่าง 0%" | Closed-hours state on `/`, `/book` and the drawer | `utils/time.js`, `CampusMapHero.jsx`, `VenuePhotoCard.jsx` |
| 2 Match real world | Admin copy leaked "PRODUCT.md", "(users.role)" | Plain Thai copy | `StaffWorkspacePages.jsx` |
| 4 Consistency | Two seats both shown as "S08"; 4–21 filled orange buttons per list | Full seat IDs everywhere; one filled primary per list | `services/demo.js`, `VenuePreviewStrip.jsx`, `BookPage.jsx` |
| 5 Error prevention | Staff could release seats still inside grace; one tap cost a student −15 | Alerts only past `POLICY` limits; presence-check dialog with the penalty, then undo | `StaffWorkspacePages.jsx`, `ConfirmDialog.jsx` |
| 5 Error prevention | Cancel didn't warn about the late-cancel penalty | Cancel dialog states the −3 rule | `BookingDetailPage.jsx` |
| 6 Recognition over recall | Seat ID truncated in the footer at the moment of confirming | Summary on its own line + full seat ID in Plex Mono | `BookingDrawer.jsx` |
| 6 / a11y | Disabled confirm gave no reason; slot and zone buttons had no names | Visible reason + `aria-describedby`; `aria-label` per slot and zone | `BookingDrawer.jsx` |
| 7 Efficiency | Flat cross-building list of alerts | Grouped by building · floor, stable order, sticky headers | `StaffWorkspacePages.jsx` |
| 8 Minimalism | Off-palette indigo heatmap with an uneven column | Orange sequential ramp, equal-width columns | `app.css`, `StaffWorkspacePages.jsx` |
| 10 Help | Penalties presented as live during the pilot | Pilot note on every penalty | `services/demo.js → PILOT_NOTE` |
| Contrast | Logo "S" 2.9:1; tab count 4.4:1 | Ink "S" on orange; muted count text | `Brand.jsx`, `ui.jsx` |
| Typography | Plus Jakarta Sans flagged as an overused default | IBM Plex Sans + Sans Thai + Mono (one superfamily) | `index.html`, `app.css` |

Deliberately left for later: a calmer Active Pass (no countdown ring hours before check-in opens; QR first on mobile).

---

## 5. Component anatomy

**CrowdBadge** (`CrowdBadge.jsx`): `[glyph] [label] • [pct]%`, pill 24 px, 13/600.
- Levels from `crowdLevel()`: ว่าง < 50% (circle), ปานกลาง 50–79% (half circle), หนาแน่น ≥ 80% (diamond), เต็ม at 100%.
- `solid` variant: white pill on photos. `CrowdMeter` is a 4 px bar, always paired with a badge.
- Closed: grey `ปิดอยู่` pill.

**VenuePhotoCard:** 16:10 illustration (tag "ภาพประกอบ") → crowd pill (top-left) and type pill (top-right) → name h3 → building · floor → "ตอนนี้ ว่าง x/y" + meter → amenity tags → full-width CTA (filled only when `featured`).

**BookingDrawer** (500 px right drawer / full-screen sheet):
- Header: name, meta, close, Stepper.
- Body: the current step.
- Sticky footer: rules callout (step 3 only), summary line (date · time · zone ⟶ seat ID), Back + primary.

**SeatTile:** 56 × 56, radius 10, printed ID in Plex Mono 12/600. State is shown by fill + icon, never colour alone:
- available: green outline
- selected: orange + ✓
- unavailable: hatched + 🔒
- reserved: amber + clock
- occupied: stone + person
- break: dashed + pause
- alert: red + ⚠
- An outlet is marked with a small plug, top-right.

**ActivePassCard:** 6 px orange top bar → status + venue + full seat ID + time → 128 px countdown ring (brand orange; red when over) + rule text → state action button → QR tile 168 px on a white plate with the booking ID.

**Patrol AlertItem:** 48 px reason icon (danger = hogging, warning = no-show / break) → full seat ID (mono) → reason with minutes and limit → space name → 56 px Secondary **ปล่อยที่นั่ง**.

**ConfirmDialog:** 440 px, title as a question, consequence lines, safe choice focused first, Escape / scrim cancels.

---

## 6. Suggested 10-minute presentation script

1. **Problem & promise** (1 min): the 30-second seat.
2. **Landing, open** (1.5 min): map ⇄ list sync, glyph + label + %, nearest-with-room. Then flip to **closed** to show the honesty rule.
3. **Booking** (2.5 min): filters, the one featured card, drawer steps 1 → 2 → 3, the seat ID at confirm, rules before commit.
4. **Active Pass** (1.5 min): QR, countdown, Break Pass, credit score with visible thresholds.
5. **Staff** (2 min): Floor Monitor → Patrol grouping → presence-check dialog → undo. Analytics heatmap (labelled sample data).
6. **Critique → polish** (1 min): 26/40 baseline, the table in §4, what is next.
7. **Design system** (0.5 min): tokens, Plex superfamily, accessibility rules.

---

## 7. Importing into Figma

### 7.1 Tokens (Tokens Studio for Figma)
1. In Figma: **Plugins → Tokens Studio for Figma** (install it from Community if needed).
2. **Settings → Add new sync → Local document**, then **Tools → Load from file** and pick `docs/figma-handoff/figma-tokens.json`. (You can also paste the file into the JSON tab.)
3. Three token sets appear: `core` (primitives, type, spacing, radii, occupancy thresholds, policy numbers), `light` and `dark`. The **Themes** menu lists **Light** and **Dark**.
4. Choose the **Light** theme → **Styles & Variables → Create styles** (colour, text and effect styles) or **Export to Figma → Variables**. Repeat with **Dark** to get the dark mode.
5. Install the fonts locally first: **IBM Plex Sans**, **IBM Plex Sans Thai** and **IBM Plex Mono** (all free on Google Fonts). Otherwise text styles fall back to a substitute.

### 7.2 Screens (html.to.design)
1. Open the artboard in a browser to check it: open `docs/figma-handoff/figma-screens-artboard.html` directly. It needs internet access for Google Fonts.
2. In Figma: **Plugins → html.to.design**. Two ways to import:
   - **From a URL:** the plugin fetches from the internet, so the page must be public. Deploy it, e.g. drop `docs/figma-handoff/` on Vercel or Netlify, or open it from GitHub Pages. Then paste the URL. Use a **viewport width ≥ 3300 px** so the desktop and mobile frames in each row sit side by side, or import at 1440 for one column.
   - **From the browser:** use the **html.to.design browser extension** on the locally opened file to capture the page, then import the capture in the plugin.
3. Each screen is a `<section data-name="Desktop / Landing — open">` sized to its device width (1440 or 390). After import, select each section and **Frame selection** (⌥⌘G) if the plugin did not create frames, then rename it from the label above it.
4. Link imported colours to the token styles. html.to.design imports raw hex values. Use **Selection colors** to swap them for the Tokens Studio styles: `#C2410C` → `color.primary`, `#F37021` → `brand.kmutt-orange`, stone hexes → the matching `color.*` neutrals.
5. Turn repeated pieces into components: CrowdBadge, SeatTile (7 variants), Button (primary / secondary / ghost / danger × default / disabled / loading), Chip, StatusBadge, Stepper (3), VenuePhotoCard and AlertItem. The **Components / Variants & states** frame has one of each.

---

## 8. Syncing Figma edits back to React

| You changed in Figma | Change in code | Then |
|---|---|---|
| A colour token (e.g. `color.primary`) | `client/src/styles/app.css` → the same `--color-*` in `@theme` (light) and `[data-theme="dark"]` (dark) | Update `figma-tokens.json` (Tokens Studio → Export) and DESIGN.md §2 |
| Occupancy thresholds | `client/src/utils/density.js → crowdLevel()` + legend text in `CrowdBadge.jsx` | `figma-tokens.json → core.occupancy`, DESIGN.md §2.3 |
| Font family or weights | `client/index.html` font `<link>` + `--font-sans` / `--font-mono` in `app.css` | DESIGN.md §3 |
| Type scale | `--text-display`, `--text-h1…h3` in `app.css` (Tailwind `text-h1` etc.) | DESIGN.md §3 |
| Radius / shadow | `--radius-*`, `--shadow-*` in `app.css` | — |
| Button look | `client/src/components/buttonClass.js` | — |
| A component's layout | The file listed in `DESIGN_ARCHITECTURE.md` §3 (Tailwind classes inline in JSX) | Re-run the artboard generator if the frame should match |
| Thai copy | Search the string in `client/src` (copy sits in the components) | — |
| Policy numbers (grace, Break Pass, penalties) | `client/src/services/demo.js → POLICY` (display), server rules in `src/` | `core.policy` tokens |

**Round-trip checklist:** edit the token or component in code → `cd client && npm run lint && npm run build` → check `/`, `/book`, `/my-bookings`, `/admin` at 1440 / 768 / 375 in both themes → regenerate the artboard if the screens changed → re-import the changed frames only.

---

## 9. Map integration note (for the demo)

- The campus map on `/` uses Google Maps when `VITE_GOOGLE_MAPS_API_KEY` is set in `client/.env` (template: `client/.env.example`; the real `.env` is gitignored). Restart `npm run dev` after changing it.
- With no key, or if the script is blocked, times out (10 s) or the key or referrer is rejected, it falls back to the SVG campus plan with the same pins, labels and closed state. The artboard shows that fallback, so it is stable to present offline.
- Before going public, restrict the key to your domains in Google Cloud (HTTP referrers + Maps JavaScript API only).
