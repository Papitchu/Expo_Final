// Brings the database schema up to date. Every statement is additive and idempotent
// (scripts/schema.sql), so this is safe to run on every server start.
//
// Why at runtime: a deploy ships new code instantly, but `npm run db:setup` against the
// hosted database is a separate manual step. If it is forgotten, every query that touches
// a new table or column fails with 500. The API therefore upgrades the schema itself before
// serving its first request (set AUTO_MIGRATE=false to turn this off).
import fs from 'node:fs';

const schema = fs.readFileSync(new URL('../scripts/schema.sql', import.meta.url), 'utf8');

// Any constant works; it only has to be the same for every instance of this app.
const MIGRATION_LOCK = 724_310_001;

/**
 * Applies schema.sql inside one transaction, holding an advisory lock so several cold-starting
 * serverless instances never run it at the same time. Then links spaces to buildings: spaces
 * created before buildings existed get a building row named after their `building` text.
 */
export async function migrate(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [MIGRATION_LOCK]);
    await client.query(schema);
    await client.query(`
      INSERT INTO buildings (id, name, lat, lng)
      SELECT 'bld-' || substr(md5(sp.building), 1, 8), sp.building, avg(sp.lat), avg(sp.lng)
      FROM spaces sp
      WHERE sp.building_id IS NULL
      GROUP BY sp.building
      ON CONFLICT DO NOTHING`);
    await client.query(`
      UPDATE spaces sp SET building_id = b.id
      FROM buildings b
      WHERE sp.building_id IS NULL AND sp.building = b.name`);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

let ready = null;

/** Express middleware: runs migrate() once per server instance before any database route. */
export function ensureSchema(pool) {
  return (req, res, next) => {
    if (process.env.AUTO_MIGRATE === 'false') return next();
    ready ??= migrate(pool).catch((error) => {
      ready = null; // try again on the next request
      throw error;
    });
    ready.then(() => next(), (error) => {
      console.error('Schema migration failed:', error);
      res.status(503).json({ error: 'ระบบกำลังเตรียมฐานข้อมูล กรุณาลองใหม่อีกครั้งในอีกสักครู่' });
    });
  };
}
