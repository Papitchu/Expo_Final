// Creates the tables and loads the sample spaces/seats. Safe to run more than once.
//   npm run db:setup              create/update (adds what is missing, keeps admin edits)
//   npm run db:setup -- --reset   DROP all tables first (deletes users and bookings!)
import '../src/env.js'; // loads .env
import fs from 'node:fs';
import { pool } from '../src/db.js';
import { buildings, spaces } from './seed-data.js';

const reset = process.argv.includes('--reset');
const schema = fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');

async function hasOldSchema() {
  const { rows } = await pool.query(
    `SELECT column_name FROM information_schema.columns WHERE table_name = 'spaces'`,
  );
  return rows.length > 0 && !rows.some((r) => r.column_name === 'category');
}

try {
  if (reset) {
    await pool.query('DROP TABLE IF EXISTS booking_participants, bookings, seats, zones, spaces, buildings, images, users CASCADE');
    console.log('Dropped existing tables.');
  } else if (await hasOldSchema()) {
    console.error(
      'This database still has the old table layout (spaces without "category").\n' +
      'Run `npm run db:setup -- --reset` to recreate it. This deletes existing users and bookings.',
    );
    process.exitCode = 1;
  }

  if (!process.exitCode) {
    await pool.query(schema);
    for (const b of buildings) {
      await pool.query(
        `INSERT INTO buildings (id, name, lat, lng) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
        [b.id, b.name, b.lat, b.lng],
      );
    }
    // Insert-only: spaces, zones and seats changed in the admin portal are left alone.
    for (const space of spaces) {
      const capacity = space.seats ? space.seats.length : space.capacity;
      const inserted = await pool.query(
        `INSERT INTO spaces (id, name, category, building, building_id, floor, lat, lng, capacity, min_group_size, amenities, rules)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (id) DO NOTHING RETURNING id`,
        [space.id, space.name, space.category, space.building, space.buildingId, space.floor, space.lat, space.lng,
          capacity, space.minGroupSize ?? null, space.amenities, space.rules],
      );
      // Seats only for a space created just now; zones for a space that has none yet
      // (this also upgrades databases created before zones existed).
      for (const label of inserted.rowCount ? space.seats ?? [] : []) {
        await pool.query(
          'INSERT INTO seats (space_id, label) VALUES ($1, $2) ON CONFLICT (space_id, label) DO NOTHING',
          [space.id, label],
        );
      }
      const hasZones = (await pool.query('SELECT 1 FROM zones WHERE space_id = $1 LIMIT 1', [space.id])).rowCount > 0;
      for (const [order, zone] of (hasZones ? [] : space.zones ?? []).entries()) {
        const { rows } = await pool.query(
          `INSERT INTO zones (space_id, name, sort_order) VALUES ($1, $2, $3)
           ON CONFLICT (space_id, name) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
          [space.id, zone.name, order],
        );
        await pool.query(
          'UPDATE seats SET zone_id = $1 WHERE space_id = $2 AND label = ANY($3::text[]) AND zone_id IS NULL',
          [rows[0].id, space.id, zone.seats],
        );
      }
    }
    // Databases created before buildings existed: link spaces to buildings by name.
    await pool.query(
      `UPDATE spaces sp SET building_id = b.id FROM buildings b WHERE sp.building_id IS NULL AND sp.building = b.name`,
    );
    console.log(`Database ready: ${spaces.length} spaces.`);
  }
} catch (error) {
  if (error.code !== 'ECONNREFUSED') throw error;
  console.error(
    'Cannot reach the database in DATABASE_URL (connection refused).\n' +
    'Start it first: for the local PGlite database run `npm run db:local` in another terminal.',
  );
  process.exitCode = 1;
} finally {
  await pool.end();
}
