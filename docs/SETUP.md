# Setup: database, local development, Vercel

## Layout

```text
client/            React app (Vite). `npm run build` writes it to the root public/.
public/            build output only — what the browser may download. Not committed.
shared/            plain JS used by client and server: hours.js, seatingModes.js, spaceOptions.js
src/               Express server. Never public.
  index.js         Express app + local server (`npm start`)
  routes/          auth.js, otp.js, spaces.js, bookings.js, admin.js, images.js
  services/        rules.js (booking rules), data.js (SQL + status sweep), session.js (check-in,
                   Break, check-out), credit.js, spaceLayout.js (seating modes + capacity),
                   otp.js, mailer.js, staff.js, images.js, settings.js
  env.js           loads .env (if present) and checks required settings
  db.js migrate.js session.js dates.js http.js
scripts/           schema.sql, seed-data.js, setup-db.js, local-db.js (run by you, not served)
tests/             node --test suites (npm test)
api/index.js       Vercel function entry: loads the Express app for /api/*
vercel.json        /api/* → api/index.js, every other path → index.html
```

## 1. Get a Postgres database

Pick one:

- **Hosted (needed for Vercel):** Project → Storage / Marketplace → add Neon or Supabase. It adds a
  connection string env var; this code reads `DATABASE_URL`, so add that name yourself if the
  integration used another one.
- **Local Postgres** you already run: use its connection string.
- **No install (PGlite):** run `npm run db:local` in a separate terminal and keep it open.
  It listens on `127.0.0.1:5433` and stores data in `.pglite/`. Set `PG_POOL_MAX=1` with it.

## 2. Run locally

```sh
npm run setup               # installs root (server) + client packages
cp .env.example .env        # fill in DATABASE_URL and SESSION_SECRET
npm run db:setup            # creates tables + sample spaces/seats (safe to re-run)
npm run dev                 # API on :3000, web on http://localhost:5173 (proxies /api)
```

Generate a secret with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

To test the production build locally: `npm run build && npm start`, then open http://localhost:3000.
The Vite dev server also listens on your LAN IP, so a phone on the same Wi-Fi can scan meeting-room QR invites.

### Upgrading an existing database

The server also upgrades the schema by itself: on the first API request after a start or deploy
it runs `scripts/schema.sql` (additive, idempotent, guarded by a Postgres advisory lock) and links
existing spaces to buildings. If that fails, the API answers 503 and logs `Schema migration failed`.
Set `AUTO_MIGRATE=false` to turn this off and migrate by hand. Sample data still comes only from
`npm run db:setup`.

`npm run db:setup` is safe to re-run: it adds new tables and columns (buildings, zones, images,
roles, QR check-in) without touching existing data, and only inserts sample spaces that are
missing — edits made in the admin portal are kept. (A sample space you hard-deleted in the admin
portal comes back on the next run; archive it or remove it from `scripts/seed-data.js`.)

Very old databases (before space categories) cannot be upgraded in place. The schema changed (categories, seats per library, group bookings). If `db:setup` reports the old
schema, reset it — **this deletes all users and bookings**:

```sh
npm run db:setup -- --reset
```

## 3. Deploy on Vercel

1. Commit `package.json`, `package-lock.json` and `client/package-lock.json`. Never commit `.env`.
2. Project Settings → Environment Variables: add `DATABASE_URL`, `SESSION_SECRET` and
   `ADMIN_EMAILS`; for email codes `SMTP_USER` (Mailjet API key), `SMTP_PASS` (Mailjet secret key),
   `MAIL_FROM` (a sender validated in Mailjet) and `OTP_SECRET` (optional: `SMTP_HOST`, `SMTP_PORT`,
   `STAFF_EMAILS`, `INVITE_TTL_MINUTES` default 15, `MAX_IMAGE_MB` default 3). Without SMTP settings
   on Vercel, sign-up codes are not delivered (the server logs a warning).
   For the Google Map, set `VITE_GOOGLE_MAPS_API_KEY` (build-time, referrer-restricted).
3. Optional: run `npm run db:setup` once from your computer with `.env` pointing at the hosted
   database to load the sample buildings, spaces and seats. Tables and columns are created
   automatically on the first request, so a deploy never runs against an old schema.
4. Push. Vercel runs `vercel-build` (builds the client into `public/`) and serves `api/index.js`
   (which loads the Express app) as the function for `/api/*`. Test on a Preview deployment first.

## Admin portal, reference photos and QR check-in

### Who can open `/admin`

| Role | Can do | How to grant |
|---|---|---|
| `student` | Book seats (default for every new account) | — |
| `staff` | `/admin/scan`: scan booking QR codes and verify member counts; monitor pages | An admin adds the email in **`/admin/staff`** (stored in the `staff_emails` table), or add it to `STAFF_EMAILS` |
| `admin` | Everything staff can, plus `/admin/spaces` (buildings, areas, zones, seats, photos, facilities, rules), `/admin/staff` and Policies | Add the email to `ADMIN_EMAILS` |

**`/admin/staff`** takes effect at once: adding an email promotes an account that already signed in
(otherwise it becomes staff at its first sign-in), and removing it demotes the account back to
student on its next request. Emails that come from `STAFF_EMAILS` / `ADMIN_EMAILS` are shown there
read-only; change those in the settings.

Roles from the settings are applied when the person signs in (or reloads the app). You can also set one directly:
`UPDATE users SET role = 'admin' WHERE email = 'name@mail.kmutt.ac.th';`. Removing an email from
the setting does not demote the account; set the role back to `student` in SQL. The server checks
the role on every admin request, so the UI hiding a menu item is never the only protection.

### Seating modes, zones and walk-in capacity

Every library or co-working space has a **seating mode** (`spaces.seating_mode`; meeting rooms
have none). The category stays as a display label; booking rules follow the mode.

| Mode | Zones it can have | Students book | `spaces.capacity` |
|---|---|---|---|
| `FIXED_SEAT` · จองระบุที่นั่ง | Fixed zones with numbered seats | A seat (required) | Number of seats (≥ 1) |
| `FREE_SEATING` · Walk-in / นั่งอิสระ | Walk-in zones with a capacity, or none | A walk-in zone, or just the space | Sum of walk-in zones, or the typed capacity |
| `HYBRID` · ผสม | Both kinds | A seat **or** a walk-in zone | Seats + walk-in capacities |

- **Create:** "เพิ่มพื้นที่" under a building opens the layout builder: name, floor, mode, then zones
  (seat prefix, start number and count, or a walk-in capacity). One save creates everything.
- **Edit:** pick the space in `/admin/spaces`. *รูปแบบที่นั่ง · Seating mode* switches the mode
  (confirm, plus a capacity when switching to walk-in with no zones). Each zone card sets its name,
  its kind (in Hybrid) and its walk-in capacity; the add-zone row creates fixed or walk-in zones.
- Capacity is recalculated by the server after every layout change (`syncCapacity`).
- Switching a space's mode, or a zone between fixed and walk-in, is refused (409) while it has
  bookings for today or later. Seats are kept when a zone or space goes walk-in (hidden, not
  deleted), so switching back restores them.
- Walk-in bookings store the zone in `bookings.zone_id`; seat bookings store `bookings.seat_id`.

### Self check-in, Break and check-out

One-person bookings (library and co-working) are checked in by the student:

- Check-in opens 10 minutes before the hour and closes 15 minutes after it starts. An hour can no
  longer be booked once its check-in window has closed. Not checked in by then: the sweep ends the
  booking as `NO_SHOW` (−10 credit) and frees the seat.
- One Break per hour: 30 minutes, or 45 when it starts 11:30–13:30 or 17:00–19:00 (Bangkok time).
  If the student is not back in time, the booking ends as `OVERTIME_BREAK` (−5).
- Check-out ends the hour early with no penalty (`CHECKED_OUT`, counts as completed, +2); the
  seat and the student's slot are free again at once.
- These rules live in `SESSION_RULES` (`src/services/session.js`); the client mirrors them in
  `SESSION_POLICY` (`client/src/hooks/useSeatSessionLogic.ts`) only for countdowns.

### Facilities and rules

Each reading area has a **Facility** and a **Rule** multi-select in `/admin/spaces`. The presets
(power outlets, Wi-Fi, quiet zone, no food or drinks, and so on) live in `shared/spaceOptions.js`,
which the API and the web app share. They are stored as keys (`wifi`, `strict_silence`) in
`spaces.amenities` / `spaces.rules`; admins can also add custom text, shown as typed. Students see
the facilities in the booking drawer and the rules again on the confirm step.

### Dev event & error monitor

`npm run dev` shows a small **Dev** tab on the left edge (or press Ctrl/⌘ + Shift + D). It logs
uncaught errors, unhandled promise rejections, `console.error`, every `/api` call (method, path,
status, latency), route changes and key actions (sign-in and role checks, QR scans and check-ins,
map pin moves, space and staff saves), with **Copy** and **Clear**. It is compiled out of production
builds. Set `VITE_DEV_MONITOR=false` in `client/.env` to hide it during development too.

### Where photos are stored

Photos are stored **in the Postgres database** (table `images`), not on disk. Vercel functions have
no permanent disk, so files saved to a folder would vanish between requests; the database works the
same locally (PGlite) and in production (Neon / Supabase), with no extra account or keys.

- Upload: the admin page shrinks each photo in the browser (max 1600 px, WebP, ~200–400 KB) and
  sends it to `PUT /api/admin/{buildings|spaces|zones}/:id/image`. The server checks the admin role,
  checks the real file type from the file's bytes (JPG, PNG or WebP only; SVG and others are
  refused) and the size (`MAX_IMAGE_MB`, default 3), then saves it.
- Replace: uploading again stores the new photo under a new id and deletes the old one.
- Delete: `DELETE` on the same path removes the photo; users see the illustrated placeholder again.
- Display: API responses include `imageUrl: /api/images/<id>`. That route is public and cached for a
  year (ids change on every replace, so a new photo always shows up immediately).

A few dozen photos at ~300 KB each is a few MB, well inside free database plans. To move to Vercel
Blob, Supabase Storage, S3 or Cloudinary later, change only `saveImage`, `deleteImage` and
`imageUrl` in `src/services/images.js`.

### Adding reference photos, step by step

1. Put your email in `ADMIN_EMAILS` (`.env` locally, Vercel Environment Variables in production)
   and restart / redeploy. The database schema upgrades itself on the next request.
2. Sign in with that email, open the avatar menu → staff workspace, then **จัดการพื้นที่**
   (`/admin/spaces`).
3. Pick a building in the left list → **อัปโหลดรูป** under *รูปอาคาร*. Choose a clear photo of the
   entrance or outside (phone photos, including HEIC, are fine: they are resized automatically).
4. Pick a reading area under that building → upload *รูปพื้นที่* (a wide shot of the room).
5. For library areas, scroll to *โซนและรูปโซน*: add zones if needed, upload a photo for each zone,
   and assign seats to zones in the seat table.
6. Use **เปลี่ยนรูป** to replace or **ลบรูป** to remove a photo at any time.
7. Check it as a student: open **จอง**, choose the area, go to step 3 — the building, area and zone
   photos appear under *ตรวจสอบสถานที่ก่อนยืนยัน*, above the confirm button. They also show on the
   booking's detail page.

Use photos KMUTT has the right to publish, and avoid recognisable people.

### QR check-in for group bookings

Every booking gets an unguessable check-in code; its QR (on the pass card and booking page) links to
`/admin/scan?code=…`. Meeting-room bookings cannot self check-in: staff open **สแกนเช็กอิน**, scan the
QR (in-app camera, a phone camera that opens the link, or by typing the code), count the people
present and confirm. The server accepts a headcount between the room's minimum group size and its
capacity, inside the check-in window (10 minutes before the slot until it ends), and records the
headcount and the staff member. One-person library and co-working bookings use self check-in
(see above). The camera needs `https://` or `localhost`; on a phone over plain `http://` LAN, type the code.

## 4. Checks after the first deploy

```sh
curl -i https://YOUR-PREVIEW-URL/api/health            # 200 {"ok":true}
curl -i https://YOUR-PREVIEW-URL/api/spaces            # 401 (login required)
curl -i https://YOUR-PREVIEW-URL/bookings              # 200, the React app (deep link works)
curl -i https://YOUR-PREVIEW-URL/src/index.js          # must NOT return server code
curl -i https://YOUR-PREVIEW-URL/scripts/schema.sql    # must NOT return the schema
curl -i https://YOUR-PREVIEW-URL/package.json          # must NOT return package.json
```

Then in the browser: sign up with an `@mail.kmutt.ac.th` address (the code arrives by email),
refresh (you should stay logged in), book a library seat for two hours, open "My bookings", check in,
start and end a Break, check out, and try the same seat/slot from a second account (rejected while held).
For a meeting room, open the QR link from two other accounts — it becomes confirmed at 3 people.
Sign in as an `ADMIN_EMAILS` account, upload a building photo in `/admin/spaces`, and check it shows
in the booking drawer's last step; scan a confirmed meeting booking's QR in `/admin/scan`.

## Troubleshooting

| Message | Cause / fix |
|---|---|
| `DATABASE_URL is not set` / `SESSION_SECRET is not set` | No `.env`, or it is empty. Run `cp .env.example .env` and fill it in. It must be named `.env` (not `.env.txt`) in the project root. |
| `Cannot reach the database` / `ECONNREFUSED ... 5432` / `5433` | Database not running. Start your Postgres, or `npm run db:local` in another terminal. |
| `Invalid URL` | Malformed `DATABASE_URL` — URL-encode special characters in the password. |
| Hangs or errors with PGlite | Set `PG_POOL_MAX=1` (PGlite serves one connection). |
| Logged out after a deploy | `SESSION_SECRET` changed; that signs everyone out. |
| `process.loadEnvFile is not a function` | Node.js older than 20.12 — update Node. |
| `Schema migration failed: Connection terminated unexpectedly` (local) | Another client held the single PGlite connection while the server started. Close other `psql`/scripts and restart `npm run dev`. |
| Sign-up code never arrives | Check `SMTP_USER` / `SMTP_PASS` / `MAIL_FROM` (the server logs `[mailer]` hints for auth and sender errors). Locally without SMTP the code is printed to the console. |
