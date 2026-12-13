# UX/UI inspection and edit plan: English names for buildings and spaces

Date: 2026-12-13. Scope: `/admin/spaces` (building and space forms, layout builder) and every
student and staff surface that shows a building or space name, in Thai and English, light and
dark, at 1280 px and 360 px.

## Method and tools

- **Framework:** the `ux-ui-design-bible` skill: Garrett's planes, the ISO 9241-110 dialogue
  principles, Fitts / Hick / Gestalt, WCAG 2.2 AA plus APCA, and a state-completeness check.
- **Measurement:** contrast was computed with WCAG 2 and APCA formulas. Layout was checked in
  headless Chromium (Playwright) by:
  - scanning each page for clipped text and horizontal overflow;
  - reading full-page screenshots at 1280 and 360 px in both themes and both languages.
- **Requested skills that are not installed:** `ux-ui-promax` and `incebable` / `incepable` are
  not available in this environment. They were not run, and nothing in this plan is attributed
  to them.
- **Installed but not used:** `ui-design-review` (`ui-review`, `ui-polish`) is installed. Its
  checklist overlaps the bible's, so this audit relies on the bible alone.

## 1. Findings before the change

| # | Where | Finding | Severity |
|---|---|---|---|
| F1 | Every surface | Buildings and spaces have one name, typed in Thai. In English mode the user gets an English UI with Thai place names, which mixes scripts in a single heading ("Opening hours · อาคาร Learning Exchange"). | High |
| F2 | Map pins (`buildingCode`) | Codes for buildings outside the known list come from the Thai name ("หอ", "อา…"). An English reader cannot decode them. | Medium |
| F3 | Search on `/book` and in the admin sidebar | Matches only the Thai name. An English-mode user who types "library" finds nothing. | High |
| F4 | `/admin/spaces` forms | There is nowhere to enter an English name. The single "ชื่อ…" label does not say which language it expects. | High |
| F5 | Sorting | Lists sorted by `name` sort Thai names, which looks unordered in English mode. | Low |
| F6 | Long names | English names are often 1.2–1.6× longer in characters than the Thai (for example "Learning Exchange Building, Central Reading Room"). Card titles, drawer headers, the floor monitor `<select>`, the analytics row headers and the Patrol group headings must wrap, not clip. The previous release replaced `truncate` with wrapping on most of these. The `<select>` options are the remaining risk. | Medium |

## 2. Edit plan

### 2.1 Form layout and validation (`/admin/spaces`)

- **A1. Put the English name next to the Thai name as a pair.**
  - Fields: "ชื่ออาคาร / Building name" and "ชื่ออาคารภาษาอังกฤษ / English name", and the same pair for spaces.
  - They sit directly next to each other with the form's 12 px gap, Thai first (Gestalt proximity: one concept, two languages).
  - The two inputs are equal width and use the same `input` token, so the pair reads as one group.
  - *Revised after the first render:* the building and space editors stack the pair. Their form column is only about 300 px wide at 1280 px (sidebar plus photo column), and two inputs side by side left about 140 px each, wrapping the hint onto three lines. The full-width layout builder keeps them side by side from `sm`.
- **A2. Each label carries a language tag** (`TH` / `EN`) that reads the same in either UI language, so an admin always knows which field is which. The inputs carry `lang="th"` / `lang="en"` (correct spell-check and screen-reader voice) and `autocomplete="off"`.
- **A3. The English name is optional.** The hint says "Optional · leave empty to show the Thai name in English mode" (ISO 9241-110 self-descriptiveness: the fallback rule is stated where the admin decides).
- **A4. Validation** follows the existing pattern:
  - server-side trim, max 120 characters (`maxLength={120}` on the input too), empty saved as NULL;
  - errors come back through the form's existing `ErrorState`, translated client-side;
  - no Latin-only rule, because names like "KX Building ห้อง 2" are legitimate.
- **A5. Layout builder** (`AdminSpaceConfig`, "เพิ่มพื้นที่"): add the same English name field next to "ชื่อพื้นที่", so creating and editing behave the same (consistency).
- **A6. Headings show the edited record in the active language.**
  - The editor heading and the sidebar list show the localized name.
  - In English mode the sidebar shows the Thai name as a secondary line, so the admin can still match records to signage.

### 2.2 Layout stability with longer or shorter names

- **B1. One helper for display names.** `placeName(x)` / `buildingName(x)` pick `nameEn` in English mode and fall back to the Thai name, so nothing renders blank. Grouping keys (`spaces.building`, building ids) stay unchanged, so a language switch never reorders or re-keys React lists (no layout shift and no lost drawer state).
- **B2. Long names wrap instead of truncating.**
  - Names wrap with `break-words` (kept from the previous audit). Names in headings get `text-wrap: balance` (Tailwind `text-balance`) so two-line titles do not leave a one-word orphan.
  - Drawer and card titles keep their close button and badge on `shrink-0`.
- **B3. Selects.** Native `<select>` options cannot wrap. The floor monitor space picker keeps `sm:max-w-xs`, and its option text uses the localized short form "space · building". Accepted: the browser shows full option text in the open list.
- **B4. Map pin codes** come from a stable code (B5), so pin size does not change when the language switches.
- **B5. `buildingCode(name, nameEn)`.** Known buildings keep their codes. Otherwise a Latin-script English name supplies the initials, and the Thai name is used only when there is no English name. The code is the same in both languages.
- **B6. Search** matches the Thai name, the English name, the building in both languages, and the floor, case-insensitively, whatever language is showing.
- **B7. Sorting.** *Checked during implementation:* no client list sorts by name. Lists sort by availability, distance or the server's order (Thai name). The server order is kept so the admin sidebar does not reshuffle when the language switches (stable position beats alphabetical order in a language the admin is only reading). No change.

### 2.3 Tokens, contrast and touch targets

- **C1. No new colours.**
  - The paired fields use the existing `input`, `text-ink-subtle` (hint) and `text-sm font-medium` (label) tokens.
  - On dark, the hint text uses `ink-subtle` (#A1A1AA on #121215, WCAG 7.3:1, APCA Lc ≈ 51). That is fine for secondary 12 px text.
  - The label uses `ink` (Lc ≈ 104).
- **C2. The secondary Thai line in the admin sidebar** uses `text-xs text-ink-subtle`. It is never the only label: the primary line carries the name.
- **C3. Touch targets.**
  - The new inputs inherit `min-h-tap` (44 px).
  - Stacked at 360 px, the pair keeps the form's 12 px gap, so the two fields cannot be mis-tapped. That is above the 24 px spacing in WCAG 2.5.8.
- **C4. Focus.** The global `:focus-visible` ring applies to the new inputs. On the narrow admin form the sticky admin header does not cover a focused field (WCAG 2.4.11), because the form scrolls under a 64 px header with `scroll-margin`.

## 3. Verification checklist

- Unit and integration tests: migration, create and edit (buildings and spaces), PATCH without `nameEn` keeps it, an empty value clears it, `/api/spaces`, `/api/spaces/:id`, catalog, bookings, a 403 for students, and the display fallback.
- In the browser, in TH and EN, light and dark, at 1280 and 360 px:
  - set an English name on a building and a space;
  - the English name appears in the student list, the drawer, My bookings, the floor monitor and analytics;
  - switching back to TH shows the Thai name;
  - the names persist after a reload;
  - a record without an English name shows Thai in English mode.
- Overflow scan: no page wider than the viewport, and no clipped text node.
