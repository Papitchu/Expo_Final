# DESIGN.md — Seatsense (seat.kmutt)

> **Supersedes** the earlier "Clownfish" editorial system (1px black borders, cream canvas, serif display).
> Direction: **modern, smart, calm campus SaaS** — soft elevation, rounded cards, warm-neutral surfaces,
> one refined **KMUTT Orange** accent. Built with React 19 + Tailwind CSS v4 (`@theme` tokens below).
>
> Source: `ui-ux-pro-max` design-system search ("campus space booking SaaS modern friendly", variance 4 /
> motion 3 / density 5). Kept from it: semantic token roles, warm slate-style neutrals,
> 150–300 ms micro-interactions, the pre-delivery checklist. **Rejected** from it: glassmorphism /
> `backdrop-filter` (PRODUCT.md bans blur for performance) and the trust-blue primary (brand is KMUTT Orange).

---

## 1. Principles

1. **Room first.** Every student page answers "is there space for me?" before anything else.
2. **One accent, used on purpose.** Orange marks *the action* and *the brand*. Crowd levels never use orange.
3. **Calm surfaces, clear depth.** Hierarchy comes from spacing, weight and soft elevation — not borders or color noise.
4. **Never color alone.** Crowd and seat status always carry shape + Thai label + number/ID.
5. **Fast and light.** No blur, no continuous animation, transitions ≤ 200 ms, `prefers-reduced-motion` respected.
6. **Honest data.** Anything mocked or illustrated is labelled (`ข้อมูลตัวอย่าง`, `ภาพประกอบ`).

---

## 2. Colors

### 2.1 Brand

| Name | Hex | Use |
|---|---|---|
| **KMUTT Orange** (brand) | `#F37021` | Logo mark, illustrations, active-tab indicator bar, progress fills, map "you are here". **Never** as a text color or behind white text (2.9:1). Dark text on it is fine (5.9:1). |

### 2.2 Semantic tokens (light / dark)

All ratios measured (WCAG 2.1). Neutrals are a warm stone scale so orange feels at home.

| Token (`--color-*`) | Light | Dark | Role / contrast |
|---|---|---|---|
| `canvas` | `#FAFAFA` | `#09090B` | Page background |
| `surface` | `#FFFFFF` | `#121215` | Cards, drawers, nav, map panel |
| `surface-2` | `#F4F4F5` | `#1C1C21` | Inset areas: inputs, segmented controls, table header, hover rows |
| `border` | `#E4E4E7` | `#27272A` | Hairlines, dividers, input outlines (decorative; not relied on for meaning) |
| `border-strong` | `#D4D4D8` | `#3F3F46` | Input outline on focus-less state, unselected chip outline (3:1 vs surface for UI) |
| `ink` | `#09090B` | `#FAFAFA` | Primary text — 19.5:1 / 19.1:1 |
| `ink-muted` | `#52525B` | `#A1A1AA` | Secondary text — 7.4:1 / 7.6:1 |
| `ink-subtle` | `#71717A` | `#8A8A93` | Captions, timestamps (≥ 4.5:1 on surface only) |
| `primary` | `#C2410C` | `#F97316` | **CTA fill**, selected seat, active chip. Light: white text 5.2:1. Dark: bold `#09090B` text 7.1:1 (never white) |
| `primary-hover` | `#9A3412` | `#EA580C` | CTA hover/pressed |
| `on-primary` | `#FFFFFF` | `#09090B` | Text/icons on `primary` |
| `primary-ink` | `#C2410C` | `#FB923C` | Links, active nav label, key numbers — 5.2:1 / 7.7:1 |
| `primary-soft` | `#FFF7ED` | `#2A1A10` | Tinted backgrounds: active nav pill, selected row, info callout |
| `primary-soft-ink` | `#9A3412` | `#FDBA74` | Text on `primary-soft` — 6.9:1 / 9+:1 |
| `ring` | `#C2410C` | `#FB923C` | Focus ring (2px, 2px offset) |
| `success` | `#15803D` | `#4ADE80` | Success text/icons — 5.0:1 / 10:1 |
| `warning` | `#B45309` | `#FBBF24` | Warning text/icons — 5.0:1 / 10.5:1 |
| `danger` | `#B91C1C` | `#F87171` | Errors, destructive buttons (white text on light 6.5:1) — 6.3:1 on dark surface |
| `scrim` | `rgb(12 10 9 / 0.5)` | `rgb(0 0 0 / 0.6)` | Behind drawers / sheets / dialogs |

**Rules**
- Text is only ever `ink`, `ink-muted`, `ink-subtle`, `primary-ink`, a `*-soft-ink`, or a status color from this table.
- One filled `primary` button per view region. Secondary actions = outline (`border-strong`) or ghost.
- Raw hex never appears in components — use tokens (`bg-primary`, `text-ink-muted`, …).

### 2.3 Crowd density (pins & badges)

Thresholds unchanged: **< 50% / 50–79% / ≥ 80%** (`crowdLevel()` in `client/src/utils/density.js`).
Deliberately green → **yellow** → red so "busy" never reads as the orange CTA.

| Level | Glyph | Pin fill (light & dark) | Badge bg / text (light) | Badge bg / text (dark) | Label |
|---|---|---|---|---|---|
| Low | ● circle | `#22C55E` | `#DCFCE7` / `#166534` (6.5:1) | `#052E16` / `#4ADE80` | `ว่าง • 35%` |
| Moderate | ◐ half circle | `#FBBF24` | `#FEF3C7` / `#92400E` (6.4:1) | `#3A2A05` / `#FBBF24` | `ปานกลาง • 65%` |
| High | ◆ diamond | `#EF4444` | `#FEE2E2` / `#991B1B` (6.8:1) | `#3B0D0D` / `#F87171` | `หนาแน่น • 90%` / `เต็ม` at 100% |

- **Pin:** 44px round code badge (`LIB`, `LX`, `CB2`; `utils/buildingCode.js`) — `#09090B` fill, 2px `#FAFAFA` rim, bold white code; a 14px crowd-colour dot on the top-right edge while open; dimmed grey rim/text when closed. Selected: `#F97316` fill, `#09090B` text, scale 1.1. No text labels under pins (they overlapped); hover/focus/click opens a status card (map corner on ≥ 640px, under the map on phones; Esc closes; hoverable per WCAG 1.4.13). Selecting a pin highlights its list row and vice versa. Google map uses the built-in DARK colour scheme (a mapId ignores `styles`; for the exact monochrome palette attach a cloud style to the Map ID).
- **Badge:** pill, 24px tall, 12px glyph + label + %, `font-medium text-sm`. No border.
- **Meter (optional, list rows):** 4px track `surface-2`, fill = pin color, width = %. Always paired with the badge text.
- Legend on every map; a list equivalent beside every map.

### 2.4 Seat states (`<SeatMap>` / `<SeatTile>`)

Tile = 44×44 min (40 on desktop pointer), radius 10, seat ID printed (`A07`; full ID `LIB-F2-A07` in tooltip/aria-label).

| State | Visual | Glyph | Who sees |
|---|---|---|---|
| Available | `surface` fill, 1.5px `#22C55E` border, `ink` ID | — (attribute dots: outlet ⚡, window ▢) | all |
| Selected | `primary` fill, `on-primary` ID | ✓ check | all |
| Unavailable / reserved | `surface-2` fill, `ink-subtle` ID, diagonal hatch | lock | students |
| Reserved – pending check-in | `#FEF3C7` / dark `#3A2A05`, `#92400E` | clock | staff |
| Occupied / on break | `#E4E4E7` / dark `#27272A` | filled dot / pause bars | staff |
| Overdue / hogging alert | `#DC2626` fill, white glyph (4.8:1) | ⚠ triangle | staff |

Seat-map legend always visible above the grid. Attribute filters (ปลั๊กไฟ / ริมหน้าต่าง / โต๊ะเดี่ยว / โต๊ะกลุ่ม) dim non-matching seats to 40% opacity rather than hiding them.

---

## 3. Typography

| Role | Family | Notes |
|---|---|---|
| Latin + numerals | **IBM Plex Sans** (400/500/600/700) | Engineered grotesque that suits a technology university; `font-variant-numeric: tabular-nums` for times, counts, countdowns |
| Thai | **IBM Plex Sans Thai** (400/500/600/700) | Designed sibling of Plex Sans: same metrics, stroke and rhythm, so mixed Thai/English lines read as one voice |
| Mono (IDs) | **IBM Plex Mono** (500/600) | Data only: seat IDs (`LIB-F2-A04`), booking IDs, seat-map labels. Never as decoration |

Stack: `"IBM Plex Sans", "IBM Plex Sans Thai", system-ui, sans-serif` — one superfamily (replaced Plus Jakarta Sans on 2026-12-06 after the critique flagged it as an overused SaaS default). Load all three via one Google Fonts `<link>` with `display=swap` and `preconnect`.

**Scale** (Thai needs taller line-height for stacked vowels/tone marks):

| Token | Size / line-height | Weight | Use |
|---|---|---|---|
| `text-display` | 40/52 (phone 30/40) | 700 | Page hero question ("ตอนนี้ที่ไหนยังว่าง?") |
| `text-h1` | 30/40 (phone 26/36) | 700 | Page titles |
| `text-h2` | 22/32 | 600 | Section titles |
| `text-h3` | 18/28 | 600 | Card titles |
| `text-base` | 16/26 | 400 | Body (never below 16 for body on phones) |
| `text-sm` | 14/22 | 400–500 | Meta, badges, table cells |
| `text-xs` | 12/18 | 500 | Overlines, legends only — never paragraphs |

Letter-spacing: `-0.01em` on h1/display (Latin only effect); none on Thai body. Max line length ~70ch.

---

## 4. Shape, elevation, spacing

**Radius:** `card` 16px · `control` 10px (buttons, inputs, seat tiles) · `sm` 6px (tags) · `pill` 999px (badges, chips, nav pills).

**Elevation** (warm-tinted, layered, never stacked on nested cards):

| Token | Light | Use |
|---|---|---|
| `shadow-xs` | `0 1px 2px rgb(28 25 23 / .05)` | Inputs, chips, small buttons |
| `shadow-card` | `0 1px 2px rgb(28 25 23 / .04), 0 4px 16px rgb(28 25 23 / .06)` | Default card |
| `shadow-raised` | `0 2px 4px rgb(28 25 23 / .04), 0 12px 28px rgb(28 25 23 / .10)` | Card hover, sticky header on scroll, popovers |
| `shadow-overlay` | `0 24px 64px rgb(28 25 23 / .22)` | Drawer, sheet, dialog |
| `shadow-pin` | `0 2px 6px rgb(9 9 11 / .25)` | Map pins |

Dark mode: shadows drop to near-invisible; depth comes from `surface` → `surface-2` steps plus a 1px `border` on cards.

**Spacing:** 4px base. Common steps 8 · 12 · 16 · 24 · 32 · 48 · 64.
- Card padding: 20 (phone 16) · 24 (desktop).
- Gap between cards: 16 (phone) / 24.
- Between page sections: 48 (phone 32) / 64 desktop.
- Container: max 1240px, side padding 16 / 24 / 32.

---

## 5. Motion

| Interaction | Duration | Easing |
|---|---|---|
| Hover / press color, shadow | 150 ms | `ease-out` |
| Chip / tab / seat select | 150 ms | `ease-out` |
| Drawer / sheet in | 200 ms (transform only) | `cubic-bezier(.2,.8,.2,1)` |
| Drawer / sheet out | 150 ms | `ease-in` |
| Toast in | 200 ms fade + 8px rise | `ease-out` |

- Animate only `transform`, `opacity`, `color`, `background-color`, `box-shadow`.
- No scroll-reveal, parallax, skeleton shimmer loops, or pulsing pins. Skeletons are static `surface-2` blocks.
- `@media (prefers-reduced-motion: reduce)` → durations 0, no transforms.
- Press feedback: `active:scale-[0.98]` on buttons and cards (disabled under reduced motion).

---

## 6. Components

All are React components in `client/src/components/`. Names match PRODUCT.md.

### Buttons
| Variant | Style |
|---|---|
| Primary | `bg-primary text-on-primary`, h-11 (44px), px-5, radius `control`, `font-semibold`, hover `primary-hover`, `shadow-xs` |
| Secondary | `bg-surface text-ink border border-border-strong`, hover `bg-surface-2` |
| Ghost | transparent, `text-ink-muted`, hover `bg-surface-2 text-ink` |
| Danger | `bg-danger text-white` (light) — only in confirm dialogs; list actions use ghost + `text-danger` |
| Icon button | 44×44, ghost, always has `aria-label` |

**One filled primary per region.** In a list of venues or alerts only the top item (best match) gets the filled primary; the rest use Secondary, so the eye has one place to land. A disabled primary always has a visible reason beside it (e.g. "เลือกที่นั่งบนผังก่อนยืนยัน", wired with `aria-describedby`).

Loading state: spinner (16px) replaces leading icon, label changes ("กำลังจอง…"), button disabled. Disabled: 45% opacity, `cursor-not-allowed`.

### Inputs
h-11, radius `control`, `bg-surface border-border-strong`, focus `ring-2 ring-ring` + border `primary`. Visible label above (14/500). Helper text below in `ink-muted`; error text in `danger` with icon, `aria-describedby`.

### Chips (filters, segmented)
Pill, h-9 (desktop) / h-11 (touch), `bg-surface border-border text-ink-muted`; selected = `bg-primary-soft text-primary-soft-ink` with a 40%-opacity `primary` border and a ✓. Segmented control = `surface-2` track with `surface` + `shadow-xs` thumb.

### Cards
`bg-surface rounded-card shadow-card` (dark: + `border border-border`). Clickable cards: whole card is the link/button, hover `shadow-raised` + `primary` border, focus ring on the card; the action line names the destination ("สำรวจพื้นที่ทั้งหมด →"), never a generic "ไปที่หน้านี้". Cards never nest — inner groupings use `surface-2` panels or dividers.

### Badges
- `<CrowdBadge>` — §2.3.
- `<StatusBadge>` (booking): pill, soft tint + dark text. ยืนยันแล้ว = success-soft, เช็กอินแล้ว = primary-soft, รอสมาชิก = warning-soft, ยกเลิก/หมดอายุ = `surface-2` + `ink-muted`, เสร็จสิ้น = `surface-2` + `ink`.

### Navigation (student)
- **Desktop/tablet ≥ 768:** sticky top bar 64px, 90%-opaque `bg-canvas` with backdrop blur + bottom hairline; gains `shadow-raised` once scrolled. Left: logo mark (orange rounded square, ink `#1C1917` "S" for ≥ 4.5:1 — the mark is decorative; wordmark beside it is the accessible name). Center: pill nav — active = inverted pill `bg-ink text-canvas` (white pill, black text in dark). Right: credit score chip (`เครดิต 92`) + avatar menu (email, theme toggle, ออกจากระบบ).
- **Phone < 768:** compact top bar (logo + avatar) and **bottom tab bar** 64px + safe-area: 3 tabs, icon (Lucide, 22px) + label; active = `primary-ink` icon/label + 3px KMUTT Orange bar on top.

### Admin shell
Left rail 240px (collapses to 72px icon rail at < 1280, drawer at < 768): Live Floor Monitor · Patrol · Policies · Analytics. Rail `bg-surface`, active item `bg-primary-soft`. Top bar shows floor picker + live clock + staff name. Content uses denser spacing (16/24).

### Overlays
- `<BookingDrawer>`: right drawer 480px (tablet 420px) on ≥ 768; full-screen sheet with drag handle on phone. Sticky header (venue name, close ✕), stepper, scrollable body, sticky footer with summary + primary button. Focus trapped, Esc closes, focus returns to the trigger.
- `<BookingDrawer>` footer: the summary sits on its own line above the buttons and never truncates — date · time · zone, then the full seat ID in Plex Mono once a seat is chosen.
- `<ConfirmDialog>`: centered alertdialog, max 440px, `shadow-overlay`; Escape/scrim cancel, focus starts on the safe choice and returns to the trigger. Used for booking cancel (states the late-cancel penalty) and staff seat release (presence check + penalty).
- Dialog: centered, max 440px, `shadow-overlay`. Toast: bottom-center (phone above tab bar), `role="status"`, 4 s, with undo where relevant.

### Stepper
3 numbered dots joined by a 2px line; done = `primary` filled ✓, current = `primary` ring + bold label, upcoming = `border-strong`. Labels: 1 วันและเวลา · 2 ชั้นและโซน · 3 เลือกที่นั่ง. Shows "ขั้นที่ 2 จาก 3" for screen readers.

### Icons
**Lucide** (`lucide-react`), 1.75 stroke, 20px default / 16px inline / 22px tab bar. No emoji as icons. Decorative icons `aria-hidden`.

### Closed and pilot states
- **Closed (outside 08:00–20:00 Bangkok, server `SLOTS`):** never show live crowd figures. Hero reads "ตอนนี้ปิดอยู่ · เปิด 08:00 น." with a primary CTA "จองรอบ HH:MM น. ล่วงหน้า →" (open: "จองที่นั่งตอนนี้ →") and a secondary "ดูตารางเวลาอาคาร" that jumps to the building list; pins dim and drop the crowd dot; building rows and venue cards show a `ปิดอยู่` pill and capacity instead of % and meters; crowd legend and "nearest with room" are hidden.
- **Pilot penalties:** while `POLICY.enforced` is false, every penalty figure in the UI carries `PILOT_NOTE` ("ช่วงทดลอง ยังไม่หักคะแนนจริง").

### Empty / loading / error states
- Loading: static skeleton blocks matching final layout (no shimmer).
- Empty: small line icon, one sentence, one action ("ยังไม่มีการจอง · ค้นหาพื้นที่").
- Error: inline `danger` callout with retry button; never just a red paragraph.

---

## 7. Page blueprints

Desktop 1280–1440 first; check every page at **1440 / 768 / 375**. No overlaps, no horizontal scroll.

### `/` — หน้าหลัก (Campus crowd map)
1. Hero row: display title "ตอนนี้ที่ไหนยังว่าง?", sub-line with live dot + "อัปเดต 14:32 น." and legend on the right.
2. 12-col: **map card** (8 cols, min-h 520, rounded-card, overflow hidden) + **building list card** (4 cols, scrollable, synced selection; selected row = `primary-soft` + inset 40%-opacity `primary` ring, no side bar). Location strip at top of list: "ใกล้คุณและยังว่าง: …" or building picker fallback. Phone: map (4:3) above list.
3. "ว่างที่สุดตอนนี้" — 4 venue rows in one card (thumb, name, meta, crowd badge, "จอง": filled on the first row only, Secondary on the rest). When closed: "จองล่วงหน้าสำหรับรอบถัดไป" with capacity instead of crowd.
4. 3 cross-link cards (icon tile in `primary-soft`, title, description, → ).

### `/book` — จองที่นั่ง
1. Title + search input (with icon, 48px) + filter chips row (type segmented: ทั้งหมด / ห้องสมุด / Co-working / ห้องประชุมกลุ่ม; amenity chips). `?type=meeting` preselects.
2. Result count + sort ("ว่างมากสุด" / "ใกล้สุด").
3. `<VenuePhotoCard>` grid — 3 cols ≥ 1280, 2 cols ≥ 768, 1 col phone. Card: 16:10 photo (illustration + `ภาพประกอบ` tag), crowd badge overlaid top-left on a white pill, name (h3), building · floor, amenity icons row, capacity, full-width "จองที่นี่" (filled on the first card only, Secondary on the rest).
4. `<BookingDrawer>` 3 steps (§6). Step 1: 7-day date strip + slot grid (remaining shown). Step 2: floor tabs + zone cards with crowd badge. Step 3: attribute chips + 2D seat map + legend. Rules callout (`primary-soft`) directly above the confirm button. Meeting rooms skip seat map; step 3 becomes group/QR explanation.
5. `<CrossLinkBanner>`: credit score + link to crowd map.

### `/my-bookings` — การจองของฉัน
1. `<ActivePassCard>` (largest element, top): venue + seat, QR (white tile, 176px), big tabular countdown ("เช็กอินภายใน 08:42"), state-specific primary action (เช็กอิน → เริ่ม Break Pass / กลับมาแล้ว → เช็กเอาต์ก่อนเวลา). Progress ring/bar in KMUTT Orange. Countdown announcements via a single `role="status"` region at 5 min, 1 min, expiry.
2. Two-column ≥ 1024: left = upcoming / history segmented list; right = `<CreditScoreCard>` (score /100 as a semicircle gauge, threshold scale 40 · 70, collapsible history).
3. 2 cross-link cards.

### `/admin` — Staff workspace (role-gated)
- **Live Floor Monitor:** counter strip (5 KPI tiles: ว่าง / จองรอเช็กอิน / ใช้งาน / พัก / แจ้งเตือน), large seat map with all 5 states, alert queue panel on the right (longest wait first; Secondary "ปล่อยที่นั่ง" → `<ConfirmDialog>` → 5 s undo toast). Seats past a policy limit render in the `alert` state on the map, matching the queue.
- **Patrol (tablet):** only seats past a `POLICY` limit (check-in grace, Break Pass length); never anything still inside grace. Grouped by building · floor in a stable order with sticky group headers and counts; every row shows the full seat ID. Release needs a presence confirmation ("ยืนยันว่าคุณอยู่ที่ที่นั่ง … และไม่มีผู้ใช้งานอยู่จริง") that states the student's penalty, then 5 s undo. 56px Secondary action buttons.
- **Policies:** form sections in cards with before/after summary and audit log table.
- **Analytics:** zone × hour heatmap (values printed in cells; sequential KMUTT orange ramp `#FFF7ED`→`#7C2D12` (dark: `#1C1C21`→`#FDBA74`), each step with its own AA text token `heat-N-ink`; `table-fixed` so every hour column is the same width), no-show and break-overrun rate cards. Banner "ข้อมูลตัวอย่าง" on all mock data.

---

## 8. Accessibility checklist (hard requirements)

- Text ≥ 4.5:1, large text / UI parts ≥ 3:1, in **both themes** (ratios in §2).
- Visible focus everywhere: `outline 2px ring, offset 2px`; never removed.
- Tap targets ≥ 44×44 on touch; ≥ 8px between adjacent targets.
- Crowd + seat state never color-only; every map has a legend and a list equivalent.
- `lang="th"`; English terms (Break Pass, Check-in, QR) left in English.
- Drawers/dialogs trap focus, close on Esc, restore focus.
- Forms: visible labels, inline errors tied with `aria-describedby`.
- Respect `prefers-reduced-motion`. **Dark is the default theme** (Obsidian black / crisp white / KMUTT orange, 60-30-10); light stays available from the avatar menu and the choice is stored in `localStorage` (`data-theme`).
- Images: `loading="lazy"`, explicit size, illustrated fallback labelled `ภาพประกอบ`.

---

## 9. Tailwind v4 `@theme` (target for `client/src/styles/app.css`)

```css
@import "tailwindcss";

@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));

@theme {
  --color-brand: #F37021;
  --color-canvas: #FAFAFA;
  --color-surface: #FFFFFF;
  --color-surface-2: #F4F4F5;
  --color-border: #E4E4E7;
  --color-border-strong: #D4D4D8;
  --color-ink: #09090B;
  --color-ink-muted: #52525B;
  --color-ink-subtle: #71717A;
  --color-primary: #C2410C;
  --color-primary-hover: #9A3412;
  --color-on-primary: #FFFFFF;
  --color-primary-ink: #C2410C;
  --color-primary-soft: #FFF7ED;
  --color-primary-soft-ink: #9A3412;
  --color-ring: #C2410C;
  --color-success: #15803D;
  --color-warning: #B45309;
  --color-danger: #B91C1C;
  --color-scrim: rgb(12 10 9 / 0.5);

  --color-crowd-low: #22C55E;
  --color-crowd-low-soft: #DCFCE7;
  --color-crowd-low-ink: #166534;
  --color-crowd-moderate: #FBBF24;
  --color-crowd-moderate-soft: #FEF3C7;
  --color-crowd-moderate-ink: #92400E;
  --color-crowd-high: #EF4444;
  --color-crowd-high-soft: #FEE2E2;
  --color-crowd-high-ink: #991B1B;

  --color-seat-alert: #DC2626;

  /* Analytics heatmap (dark overrides: #1C1C21 / #431407 / #9A3412 / #EA580C / #FDBA74) */
  --color-heat-0: #FFF7ED;  --color-heat-0-ink: #7C2D12;
  --color-heat-1: #FED7AA;  --color-heat-1-ink: #7C2D12;
  --color-heat-2: #FB923C;  --color-heat-2-ink: #431407;
  --color-heat-3: #C2410C;  --color-heat-3-ink: #FFFFFF;
  --color-heat-4: #7C2D12;  --color-heat-4-ink: #FFFFFF;

  --font-sans: "IBM Plex Sans", "IBM Plex Sans Thai", system-ui, sans-serif;
  --font-mono: "IBM Plex Mono", ui-monospace, "SF Mono", Menlo, monospace;

  --radius-card: 16px;
  --radius-control: 10px;
  --radius-pill: 999px;

  --shadow-xs: 0 1px 2px rgb(28 25 23 / 0.05);
  --shadow-card: 0 1px 2px rgb(28 25 23 / 0.04), 0 4px 16px rgb(28 25 23 / 0.06);
  --shadow-raised: 0 2px 4px rgb(28 25 23 / 0.04), 0 12px 28px rgb(28 25 23 / 0.10);
  --shadow-overlay: 0 24px 64px rgb(28 25 23 / 0.22);
  --shadow-pin: 0 2px 6px rgb(9 9 11 / 0.25);

  --container-content: 1240px;
  --spacing-tap: 44px;
  --spacing-topbar: 64px;
  --spacing-tabbar: 64px;
}

/* Dark: the default unless the user picked light (index.html resolves data-theme before paint). */
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) { /* same block as [data-theme="dark"] */ }
}
[data-theme="dark"] {
  --color-canvas: #09090B;
  --color-surface: #121215;
  --color-surface-2: #1C1C21;
  --color-border: #27272A;
  --color-border-strong: #3F3F46;
  --color-ink: #FAFAFA;
  --color-ink-muted: #A1A1AA;
  --color-ink-subtle: #8A8A93;
  --color-primary: #F97316;
  --color-primary-hover: #EA580C;
  --color-on-primary: #09090B;
  --color-primary-ink: #FB923C;
  --color-primary-soft: #2A1A10;
  --color-primary-soft-ink: #FDBA74;
  --color-ring: #FB923C;
  --color-success: #4ADE80;
  --color-warning: #FBBF24;
  --color-danger: #F87171;
  --color-crowd-low-soft: #052E16;
  --color-crowd-low-ink: #4ADE80;
  --color-crowd-moderate-soft: #3A2A05;
  --color-crowd-moderate-ink: #FBBF24;
  --color-crowd-high-soft: #3B0D0D;
  --color-crowd-high-ink: #F87171;
  --shadow-card: 0 1px 2px rgb(0 0 0 / 0.3);
  --shadow-raised: 0 8px 24px rgb(0 0 0 / 0.4);
}
```

> Implementation note (Step 3): the dark block is applied both under `prefers-color-scheme: dark` (guarded by
> `:root:not([data-theme="light"])`) and under `[data-theme="dark"]`; the `dark:` variant targets the latter, and a tiny
> boot script sets `data-theme` from `localStorage` or the OS before first paint. Every page is on Tailwind;
> `client/src/styles/app.css` is the only stylesheet.

---

## 10. Pre-delivery checklist

- [ ] No emoji icons; Lucide only, labelled or `aria-hidden`
- [ ] `cursor-pointer` + hover + focus + active states on every interactive element
- [ ] Contrast verified light **and** dark
- [ ] Crowd/seat status has shape + label + number
- [ ] 1440 / 768 / 375 checked — no overlap, no horizontal scroll, bottom tab bar never covers content
- [ ] Loading, empty, error states present for every data view
- [ ] Mock data and illustrations labelled
- [ ] `prefers-reduced-motion` respected; no animation > 200 ms; no `backdrop-filter`
