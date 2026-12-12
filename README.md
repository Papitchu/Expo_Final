# Seatsense · KMUTT Study Space Booking

A web application for finding and booking library seats, co-working spaces, and meeting rooms across King Mongkut's University of Technology Thonburi (KMUTT).

Built with **React + Vite** on the frontend, **Node.js + Express** on the backend, and **PostgreSQL** for data storage. For detailed installation guides and Vercel deployment instructions, check out [docs/SETUP.md](docs/SETUP.md).

---

## Quick Start

Make sure you have **Node.js 20.12+** installed before getting started.

```sh
npm run setup                 # Install dependencies for both server and client
cp .env.example .env          # Set up your DATABASE_URL and SESSION_SECRET
npm run db:setup              # Create database tables & seed sample spaces/seats (safe to re-run)
npm run dev                   # Start API (:3000) + Frontend (http://localhost:5173)
npm test                      # Run booking rule unit tests (no database required)
```

### Don't have PostgreSQL installed locally?
No problem! Keep `npm run db:local` running in a separate terminal window. This spins up an embedded PGlite database inside the `.pglite/` folder. Then, add the following to your `.env` file:

```env
DATABASE_URL=postgres://postgres@127.0.0.1:5433/postgres
PG_POOL_MAX=1
```

### Signing Up & Logging In
Register at `/register` using a `@mail.kmutt.ac.th` email address and verify your account with the 6-digit code sent to your inbox (powered by Mailjet SMTP—see the `SMTP_*` variables in `.env.example`). 

> **Tip:** If you haven't configured SMTP yet, the 6-digit verification code will be printed directly in your server console. If you forget your password, click **"Forgot password?"** on the login screen.

---

## Key Features

- **7-Day Persistent Sessions**: Uses `httpOnly` session cookies so returning users land straight on the Home screen.
- **Building-Grouped Dashboard**: The home page organizes spaces by building, displaying overall crowd density, distance from you, and available spaces inside.
- **Live Crowd Density**: Calculated as `active users in current slot ÷ total capacity`, color-coded in **Green** (<50%), **Yellow** (50–80%), and **Red** (≥80%), updating automatically every 20 seconds.
- **Nearest Spaces**: Uses GPS (`navigator.geolocation`) to find the closest buildings, with a manual selector fallback if location access is declined.
- **Search & Filter**: Easily filter spaces by type (Library / Co-working / Meeting Room) or search by name.
- **Server & Database-Enforced Booking Rules**:

| Space Type | Booking Rules |
| :--- | :--- |
| **Library** | 1 person per seat per time slot. Specific seat selection is required. |
| **Co-working** | Individual bookings, capped at the space's maximum capacity. |
| **Meeting Room** | Full room reservation. Requires at least 3 members joining via a QR code or invite link (expires in 15 minutes). |

- **Booking Limits**: Users can hold 1 active booking per time slot, book up to 7 days in advance, in 1-hour blocks (08:00–20:00 ICT).
- **My Bookings**: View upcoming reservations, check statuses, cancel bookings, and check in (available from 10 minutes before the slot starts until it ends).

---

## Project Structure

```text
client/                 React frontend (Vite) — builds into the root public/ folder
  src/pages/            User views: Login, Onboarding, Home, Book, MyBookings, BookingDetail, JoinGroup
  src/pages/admin/      Staff & Admin views: ManageSpaces, ManageStaff, ScanCheckin, StaffWorkspacePages
  src/components/       Reusable UI components (ui.jsx, SeatMap, BookingDrawer, QRInvite, etc.) + admin/
  src/context/          AuthContext (login state) and booking store
  src/services/         API clients (auth, spaces, bookings, admin) + mock/demo data (demo.js)
  src/hooks/ src/utils/ Custom hooks & helpers: usePolling, useGeolocation, useTheme, density, distance, format
  src/styles/app.css    Design tokens and global styles (Tailwind v4)
shared/                 Shared constants, amenities, and rules used by both frontend and API
src/                    Express backend (not served directly to the browser)
  index.js              Express app & local server entry point (npm start)
  routes/               API endpoints: auth.js, spaces.js, bookings.js, admin.js, images.js
  services/             Core logic: rules.js (booking validation), data.js (SQL queries), images.js, staff.js
  env.js                Environment variable loader and validator
  db.js migrate.js session.js dates.js http.js
scripts/                Database utilities: schema.sql, seed-data.js, setup-db.js, local-db.js
tests/                  Unit tests (npm test)
docs/                   Documentation: SETUP.md, DESIGN_ARCHITECTURE.md, figma-handoff/
public/                 Production build output from npm run build (git-ignored)
api/index.js            Vercel serverless entry point (routes /api/* to Express)
vercel.json             Vercel routing config (/api/* to backend, all other routes to React SPA)
DESIGN.md PRODUCT.md    Design system & product decisions (kept at root for design tool integrations)
```

---

## API Reference

All endpoints except `/api/auth/*` and `/api/health` require an authenticated session.

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Log in with a verified account `{ email, password }` |
| `POST` | `/api/auth/register/request` | Request a 6-digit registration code `{ name, email, password }` |
| `POST` | `/api/auth/register/verify` | Verify code, create account, and log in `{ email, code }` |
| `POST` | `/api/auth/password/forgot` | Request a password reset code (returns identical response for all emails) `{ email }` |
| `POST` | `/api/auth/password/reset` | Verify code, set new password, and log in `{ email, code, password }` |
| `POST` | `/api/auth/logout` | End current session |
| `GET` | `/api/auth/me` | Get current user profile (returns `401` if unauthenticated) |
| `GET` | `/api/spaces` | List all spaces along with `activeCount` and `density` |
| `GET` | `/api/spaces/:id` | Get detailed information for a specific space |
| `GET` | `/api/spaces/:id/availability` | Get daily slot availability (`?date=YYYY-MM-DD`) |
| `GET` | `/api/bookings` | List current user's bookings |
| `POST` | `/api/bookings` | Create a new booking `{ spaceId, date, slot, seatId? }` |
| `GET` | `/api/bookings/:id` | Get details for a specific booking |
| `POST` | `/api/bookings/:id/cancel` | Cancel a booking (owner only) |
| `POST` | `/api/bookings/:id/checkin` | Self check-in to a booking |
| `GET` | `/api/bookings/invite/:token` | Preview a meeting room group invitation |
| `POST` | `/api/bookings/join/:token` | Join a meeting room group booking |
| `GET` | `/api/images/:id` | Fetch reference photos (public, cached for 1 year) |
| `GET` / `POST` | `/api/admin/checkin/:code` | Look up booking via QR / confirm check-in `{ headcount }` *(staff, admin)* |
| `GET` | `/api/admin/floor/:spaceId` | Seat and walk-in zone states for the current hour, derived from bookings *(staff, admin)* |
| `GET` | `/api/admin/floor` | The same for every reading / co-working space (Patrol queue) *(staff, admin)* |
| `POST` / `DELETE` | `/api/admin/floor/cleared/:bookingId` | Mark a seat the system released (no-show, Break overrun) as checked and clear / undo *(staff, admin)* |
| `GET` | `/api/admin/analytics?days=7\|30` | No-show and Break-overrun rates, average session, hourly density *(staff, admin)* |
| `GET` | `/api/admin/catalog` | Fetch full catalog of buildings, spaces, zones, and seats *(admin)* |
| `POST` / `PATCH` / `DELETE` | `/api/admin/{buildings\|spaces\|zones\|seats}[/:id]` | Create, update, or delete campus spaces and seats *(admin)* |
| `POST` | `/api/admin/spaces/:id/{zones\|seats}` | Add new zones or seats to a space *(admin)* |
| `PUT` / `DELETE` | `/api/admin/{buildings\|spaces\|zones}/:id/image` | Upload, replace, or delete reference photos (binary image body) *(admin)* |

For instructions on setting up admin roles, image storage, and uploading reference photos, see [docs/SETUP.md](docs/SETUP.md#admin-portal-reference-photos-and-qr-check-in).

---

## Customizing & Extending the App

Want to tweak the design or adapt the booking logic? Here is where to start:

1. **Map out user flows first**: Define who is using the app and their step-by-step journey (e.g., *Find space → Pick time slot → Confirm booking*) before jumping into code.
2. **Wireframe layouts**: Sketch out content hierarchy and button placements on paper or Figma before styling.
3. **Edit page layouts & copy**: Modify components inside `client/src/pages/` (e.g., `LoginPage.jsx`, `HomePage.jsx`).
4. **Adjust styling**: Styles are modularized inside `client/src/styles/` (e.g., primary buttons are `.primary-action` in `auth.css`; density badges are `.density-*` in `spaces.css`).
5. **Manage spaces & seats**: Log in as an admin and use `/admin/spaces` to add or edit buildings, zones, seats, and photos. *(Note: `scripts/seed-data.js` is only used for initializing fresh databases).*
6. **Update booking rules**: Edit `src/services/rules.js`. Double-bookings are also prevented at the database level via unique indexes in `scripts/schema.sql`.
7. **Swap the logo**: Replace `client/public/logo.svg` (and `favicon.svg`). All pages render the logo through the `<BrandMark>` component.

---

## Current Limitations

- **Demo Registration Mode**: Self-registration accepts any `@mail.kmutt.ac.th` email address (validated on both client and server) without strict university SSO enforcement.
- **Lazy Status Updates**: Booking statuses like *"Expired"* or *"Completed"* are evaluated and updated dynamically whenever an API request is made, rather than via a background cron job.