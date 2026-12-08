# Setup: database, local development, Vercel

## Layout

```text
client/            React app (Vite). `npm run build` writes it to the root public/.
public/            build output only — what the browser may download. Not committed.
src/               Express server. Never public.
  index.js         Express app + local server (`npm start`)
  routes/          auth.js, spaces.js, bookings.js
  services/        rules.js (booking rules), data.js (SQL + status sweep)
  env.js           loads .env (if present) and checks required settings
  db.js session.js dates.js http.js
scripts/           schema.sql, seed-data.js, setup-db.js, local-db.js (run by you, not served)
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
   `ADMIN_EMAILS` (optional: `STAFF_EMAILS`, `INVITE_TTL_MINUTES` default 15, `MAX_IMAGE_MB` default 3).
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
headcount and the staff member. One-person library and co-working bookings keep the self check-in
button. The camera needs `https://` or `localhost`; on a phone over plain `http://` LAN, type the code.

## 4. Checks after the first deploy

```sh
curl -i https://YOUR-PREVIEW-URL/api/health            # 200 {"ok":true}
curl -i https://YOUR-PREVIEW-URL/api/spaces            # 401 (login required)
curl -i https://YOUR-PREVIEW-URL/bookings              # 200, the React app (deep link works)
curl -i https://YOUR-PREVIEW-URL/src/index.js          # must NOT return server code
curl -i https://YOUR-PREVIEW-URL/scripts/schema.sql    # must NOT return the schema
curl -i https://YOUR-PREVIEW-URL/package.json          # must NOT return package.json
```

Then in the browser: log in with an `@mail.kmutt.ac.th` address, refresh (you should stay logged in),
book a library seat, open "My bookings", and try the same seat/slot from a second account (rejected).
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
