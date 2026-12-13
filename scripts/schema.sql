-- SeatSense schema (PostgreSQL). Safe to run more than once.

CREATE TABLE IF NOT EXISTS users (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT,                       -- stays empty if you go OAuth-only
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS spaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('library', 'coworking', 'meeting')),
  building TEXT NOT NULL,
  floor TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  capacity INTEGER NOT NULL CHECK (capacity > 0),  -- kept in sync with the layout (src/services/spaceLayout.js)
  min_group_size INTEGER,                           -- meeting rooms only
  amenities TEXT[] NOT NULL DEFAULT '{}',
  rules TEXT[] NOT NULL DEFAULT '{}'
);

-- Individually bookable seats (library spaces only).
CREATE TABLE IF NOT EXISTS seats (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  UNIQUE (space_id, label)
);

CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,                               -- e.g. BK-1A2B3C4D
  owner_id INTEGER NOT NULL REFERENCES users(id),
  space_id TEXT NOT NULL REFERENCES spaces(id),
  seat_id INTEGER REFERENCES seats(id),              -- numbered seat (FIXED_SEAT / HYBRID)
  booking_date DATE NOT NULL,
  slot TEXT NOT NULL,                                -- start time, e.g. '09:00'
  status TEXT NOT NULL
    CHECK (status IN ('pending_group', 'confirmed', 'checked_in', 'cancelled', 'expired', 'completed')),
  invite_token TEXT UNIQUE,                          -- meeting rooms while pending_group
  invite_expires_at TIMESTAMPTZ,
  checked_in_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Everyone in a booking, including the owner. Meeting rooms have 3+ rows.
CREATE TABLE IF NOT EXISTS booking_participants (
  booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (booking_id, user_id)
);

-- One active booking per library seat, day and slot. The database enforces this, so two
-- people clicking at the same moment can never both get the seat.
CREATE UNIQUE INDEX IF NOT EXISTS one_active_seat_booking
  ON bookings (seat_id, booking_date, slot)
  WHERE seat_id IS NOT NULL AND status IN ('pending_group', 'confirmed', 'checked_in');

CREATE INDEX IF NOT EXISTS bookings_space_slot_idx ON bookings (space_id, booking_date, slot);
CREATE INDEX IF NOT EXISTS participants_user_idx ON booking_participants (user_id);

-- ---------------------------------------------------------------------------------------
-- Admin portal, reference images and QR check-in (added 2026-12). Every statement below is
-- additive (IF NOT EXISTS), so `npm run db:setup` upgrades an existing database in place.
-- ---------------------------------------------------------------------------------------

-- student: books seats · staff: scans check-in QR codes · admin: staff + manages spaces/images.
-- Set by ADMIN_EMAILS / STAFF_EMAILS in .env at sign-in, or by hand:
--   UPDATE users SET role = 'admin' WHERE email = 'name@mail.kmutt.ac.th';
ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'student'
  CHECK (role IN ('student', 'staff', 'admin'));

-- Reference photos, stored in Postgres so they work the same locally and on Vercel (which
-- has no persistent disk). Served by GET /api/images/:id. A replaced photo gets a new id,
-- so browsers can cache each URL forever. See src/services/images.js to switch storage.
CREATE TABLE IF NOT EXISTS images (
  id TEXT PRIMARY KEY,
  content_type TEXT NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
  byte_size INTEGER NOT NULL,
  data BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS buildings (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  image_id TEXT REFERENCES images(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- A space is a reading area inside a building. `spaces.building` keeps the building's name
-- (the app and map group by it); the admin API keeps it in step with buildings.name.
ALTER TABLE spaces ADD COLUMN IF NOT EXISTS building_id TEXT REFERENCES buildings(id) ON DELETE RESTRICT;
ALTER TABLE spaces ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE spaces ADD COLUMN IF NOT EXISTS image_id TEXT REFERENCES images(id) ON DELETE SET NULL;
-- Spaces with booking history are archived instead of deleted, so old bookings still resolve.
ALTER TABLE spaces ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

-- Zones group the seats of a library space (e.g. "window side"), each with its own photo.
CREATE TABLE IF NOT EXISTS zones (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  image_id TEXT REFERENCES images(id) ON DELETE SET NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  UNIQUE (space_id, name)
);

ALTER TABLE seats ADD COLUMN IF NOT EXISTS zone_id INTEGER REFERENCES zones(id) ON DELETE SET NULL;
-- Seats with booking history are retired instead of deleted; adding the label again revives it.
ALTER TABLE seats ADD COLUMN IF NOT EXISTS retired_at TIMESTAMPTZ;

-- QR check-in. checkin_code is the unguessable value in the booking's QR code. Staff scan it,
-- count the people present, and the server stores the headcount and who verified it.
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS checkin_code TEXT UNIQUE;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS expected_members INTEGER NOT NULL DEFAULT 1;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS checked_in_count INTEGER;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS checked_in_by INTEGER REFERENCES users(id);

-- Bookings made before QR check-in existed get a code too.
UPDATE bookings SET checkin_code = md5(random()::text || id) WHERE checkin_code IS NULL;
UPDATE bookings b SET expected_members = (SELECT COUNT(*) FROM booking_participants p WHERE p.booking_id = b.id)
  WHERE b.expected_members = 1 AND b.space_id IN (SELECT id FROM spaces WHERE category = 'meeting');

CREATE INDEX IF NOT EXISTS zones_space_idx ON zones (space_id);
CREATE INDEX IF NOT EXISTS seats_zone_idx ON seats (zone_id);

-- ---------------------------------------------------------------------------------------
-- Staff access list, facility and rule presets (added 2026-12-08). Additive and idempotent.
-- ---------------------------------------------------------------------------------------

-- KMUTT mailboxes an admin granted Staff access to in /admin/staff. Works alongside the
-- STAFF_EMAILS / ADMIN_EMAILS settings: an email in either list signs in as staff (admin wins).
-- Adding an email promotes an existing student account at once; removing it demotes the
-- account back to student unless STAFF_EMAILS / ADMIN_EMAILS still lists it.
CREATE TABLE IF NOT EXISTS staff_emails (
  email TEXT PRIMARY KEY CHECK (email = lower(email) AND email ~ '^[^[:space:]@]+@mail\.kmutt\.ac\.th$'),
  added_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- spaces.amenities / spaces.rules now hold preset keys from shared/spaceOptions.js (e.g. 'wifi',
-- 'strict_silence') next to any custom text. Convert the original sample wording to keys once;
-- array_replace is a no-op when the text is gone, and duplicates are dropped in order.
UPDATE spaces SET amenities = ARRAY(
  SELECT v FROM unnest(
    array_replace(array_replace(array_replace(array_replace(array_replace(array_replace(
      amenities, 'ปลั๊กไฟทุกที่นั่ง', 'outlet'), 'ปลั๊กไฟ', 'outlet'), 'Wi-Fi', 'wifi'),
      'เครื่องปรับอากาศ', 'ac'), 'ไวท์บอร์ด', 'whiteboard'), 'จอแสดงผล', 'tv_hdmi')
  ) WITH ORDINALITY AS t(v, i) GROUP BY v ORDER BY MIN(i)
)
WHERE amenities && ARRAY['ปลั๊กไฟทุกที่นั่ง', 'ปลั๊กไฟ', 'Wi-Fi', 'เครื่องปรับอากาศ', 'ไวท์บอร์ด', 'จอแสดงผล'];

UPDATE spaces SET rules = ARRAY(
  SELECT v FROM unnest(
    array_replace(array_replace(array_replace(array_replace(
      rules, 'งดใช้เสียง', 'strict_silence'), 'งดใช้เสียงโดยเด็ดขาด', 'strict_silence'),
      'ห้ามนำอาหารเข้าพื้นที่', 'no_food_drink'), 'พูดคุยได้ด้วยเสียงเบา', 'low_volume')
  ) WITH ORDINALITY AS t(v, i) GROUP BY v ORDER BY MIN(i)
)
WHERE rules && ARRAY['งดใช้เสียง', 'งดใช้เสียงโดยเด็ดขาด', 'ห้ามนำอาหารเข้าพื้นที่', 'พูดคุยได้ด้วยเสียงเบา'];

-- ---------------------------------------------------------------------------------------
-- Building opening hours (added 2026-12-10). Additive and idempotent. Rules live in
-- shared/hours.js, used by both the API and the web app.
-- ---------------------------------------------------------------------------------------

-- Weekly schedule, one row per ISO weekday (1 = Monday … 7 = Sunday). A building with no row
-- for a day is open 08:00–20:00 that day (the hours every building had before this table).
-- Times are whole hours 'HH:00'; close_time may be '24:00' (midnight at the end of the day).
CREATE TABLE IF NOT EXISTS building_hours (
  building_id TEXT NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  weekday SMALLINT NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  mode TEXT NOT NULL CHECK (mode IN ('open', '24h', 'closed')),
  open_time TEXT CHECK (open_time ~ '^([01][0-9]|2[0-3]):00$'),
  close_time TEXT CHECK (close_time ~ '^([01][0-9]|2[0-4]):00$'),
  CHECK (mode <> 'open' OR (open_time IS NOT NULL AND close_time IS NOT NULL AND close_time > open_time)),
  PRIMARY KEY (building_id, weekday)
);

-- Date exceptions: public holidays and maintenance (closed), special hours (open), and
-- exam-week late or 24-hour opening (extended). They win over the weekly schedule.
CREATE TABLE IF NOT EXISTS building_hour_overrides (
  building_id TEXT NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  on_date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open', 'closed', 'extended')),
  open_time TEXT CHECK (open_time ~ '^([01][0-9]|2[0-3]):00$'),
  close_time TEXT CHECK (close_time ~ '^([01][0-9]|2[0-4]):00$'),
  note TEXT CHECK (char_length(note) <= 120),
  CHECK (status = 'closed' OR (open_time IS NOT NULL AND close_time IS NOT NULL AND close_time > open_time)),
  updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (building_id, on_date)
);

-- Emergency switch: while set, the building takes no bookings on any date (the note says why).
ALTER TABLE buildings ADD COLUMN IF NOT EXISTS maintenance_note TEXT;

-- ---------------------------------------------------------------------------------------
-- App-wide settings and the credit score (added 2026-12-11). Additive and idempotent.
-- ---------------------------------------------------------------------------------------

-- Feature switches an admin changes in /admin/policies, one row per key.
--   credit_score_enabled: when false the credit score is hidden and never limits bookings.
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO app_settings (key, value) VALUES ('credit_score_enabled', 'true') ON CONFLICT (key) DO NOTHING;

-- Set when the owner cancels within the late-cancel window before the slot starts (a credit
-- penalty). Cancellations by staff (building closed) never set it.
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS late_cancel BOOLEAN NOT NULL DEFAULT false;

-- ---------------------------------------------------------------------------------------
-- Email OTP verification (added 2026-12-11). Additive and idempotent.
-- ---------------------------------------------------------------------------------------

-- Accounts prove their KMUTT mailbox before they can sign in. The column is added and the
-- accounts that existed before email verification are backfilled exactly once, so a later run
-- of this file never verifies an account by accident.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'users' AND column_name = 'email_verified_at'
  ) THEN
    ALTER TABLE users ADD COLUMN email_verified_at TIMESTAMPTZ;
    UPDATE users SET email_verified_at = now();
  END IF;
END $$;

-- One live code per (email, purpose). code_hash = HMAC-SHA256(OTP_SECRET, purpose:email:code);
-- the code itself is never stored. Registration keeps the pending name and password hash here,
-- so no account exists until the mailbox is proven.
CREATE TABLE IF NOT EXISTS otp_verifications (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email TEXT NOT NULL CHECK (email = lower(email)),
  purpose TEXT NOT NULL CHECK (purpose IN ('register', 'reset_password')),
  code_hash TEXT NOT NULL,
  pending_name TEXT,
  pending_password_hash TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  resend_count INTEGER NOT NULL DEFAULT 0,
  last_sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS otp_verifications_live_idx ON otp_verifications (email, purpose) WHERE used_at IS NULL;

-- Every OTP email sent (or deliberately not sent), for the per-email and per-IP hourly limits.
-- Kept in Postgres: serverless instances share no memory. Rows older than a day are pruned.
CREATE TABLE IF NOT EXISTS otp_send_log (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email TEXT NOT NULL,
  ip TEXT,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS otp_send_log_email_idx ON otp_send_log (email, sent_at);
CREATE INDEX IF NOT EXISTS otp_send_log_ip_idx ON otp_send_log (ip, sent_at);

-- ---------------------------------------------------------------------------------------
-- Seat sessions: Break, early check-out and the reason a booking ended (added 2026-12-12).
-- Additive and idempotent. The status values are unchanged: a check-out ends a booking as
-- 'completed', so the seat is free again at once (completed is not a blocking status).
-- ---------------------------------------------------------------------------------------
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS break_started_at TIMESTAMPTZ;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS break_until TIMESTAMPTZ;
-- One Break per booking: set when a Break starts and never cleared.
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS break_used BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS checked_out_at TIMESTAMPTZ;
-- CHECKED_OUT, TIME_UP, ENDED_ON_BREAK, NO_SHOW, OVERTIME_BREAK. NULL on older rows.
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS end_reason TEXT;

-- ---------------------------------------------------------------------------------------
-- Seating modes (added 2026-12-13). Additive and idempotent; see shared/seatingModes.js.
--   spaces.seating_mode  FIXED_SEAT | FREE_SEATING | HYBRID (NULL for meeting rooms)
--   zones.seating_mode   FIXED_SEAT (numbered seats) | FREE_SEATING (walk-in, zones.capacity)
--   bookings.zone_id     the walk-in zone a seatless booking counts against
-- ---------------------------------------------------------------------------------------
ALTER TABLE spaces ADD COLUMN IF NOT EXISTS seating_mode TEXT
  CHECK (seating_mode IS NULL OR seating_mode IN ('FIXED_SEAT', 'FREE_SEATING', 'HYBRID'));
-- Spaces from before seating modes keep behaving as their category did.
UPDATE spaces SET seating_mode = CASE category WHEN 'coworking' THEN 'FREE_SEATING' ELSE 'FIXED_SEAT' END
  WHERE seating_mode IS NULL AND category <> 'meeting';

ALTER TABLE zones ADD COLUMN IF NOT EXISTS seating_mode TEXT NOT NULL DEFAULT 'FIXED_SEAT'
  CHECK (seating_mode IN ('FIXED_SEAT', 'FREE_SEATING'));
ALTER TABLE zones ADD COLUMN IF NOT EXISTS capacity INTEGER CHECK (capacity IS NULL OR capacity > 0);

ALTER TABLE bookings ADD COLUMN IF NOT EXISTS zone_id INTEGER REFERENCES zones(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS bookings_zone_slot_idx ON bookings (zone_id, booking_date, slot) WHERE zone_id IS NOT NULL;

-- ---------------------------------------------------------------------------------------
-- Staff floor monitor (added 2026-12-12). Additive and idempotent.
--   bookings.cleared_at / cleared_by: a staff member checked a seat the system released
--   (Break overrun, no-show) and confirmed it is clear, so it leaves the Patrol queue.
-- ---------------------------------------------------------------------------------------
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS cleared_at TIMESTAMPTZ;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS cleared_by INTEGER REFERENCES users(id);

-- ---------------------------------------------------------------------------------------
-- Booking policy history (added 2026-12-13). Additive and idempotent.
--   app_settings now also holds the booking policy an admin edits in /admin/policies
--   (check-in window, Break lengths, booking window, daily cap, exam mode, credit points,
--   default meeting-room minimum); src/services/settings.js lists every key and its range.
--   settings_audit records each change: who, when, old → new.
-- ---------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS settings_audit (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  key TEXT NOT NULL,
  old_value JSONB,
  new_value JSONB NOT NULL,
  changed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS settings_audit_changed_idx ON settings_audit (changed_at DESC);

-- ---------------------------------------------------------------------------------------
-- English names (added 2026-12-13). Additive and idempotent.
--   buildings.name_en / spaces.name_en: optional English display names. NULL (or empty) means
--   "no English name": the app falls back to `name`, so nothing ever renders blank.
-- ---------------------------------------------------------------------------------------
ALTER TABLE buildings ADD COLUMN IF NOT EXISTS name_en TEXT;
ALTER TABLE spaces ADD COLUMN IF NOT EXISTS name_en TEXT;
