// Reference-image storage. Images live in the Postgres `images` table, so they work the same
// with the local PGlite database and on Vercel (whose functions have no persistent disk).
// To move to Vercel Blob, Supabase Storage, S3 or Cloudinary later, change only saveImage,
// deleteImage and imageUrl here: callers just keep the returned id.
import { randomBytes } from 'node:crypto';
import { HttpError } from '../http.js';

/** Vercel rejects request bodies over 4.5 MB; the admin UI shrinks photos to ~300 KB first. */
export const MAX_IMAGE_BYTES = Number(process.env.MAX_IMAGE_MB || 3) * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Real file type from the first bytes. The Content-Type header alone is not trusted. */
export function sniffImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export function imageUrl(id) {
  return id ? `/api/images/${id}` : null;
}

/** Validates and stores an uploaded image; returns its new id. */
export async function saveImage(db, buffer) {
  if (!Buffer.isBuffer(buffer) || !buffer.length) throw new HttpError(400, 'ไม่พบไฟล์รูปภาพ');
  if (buffer.length > MAX_IMAGE_BYTES) throw new HttpError(413, 'ไฟล์ใหญ่เกินไป');
  const type = sniffImageType(buffer);
  if (!type) throw new HttpError(415, 'รองรับเฉพาะไฟล์ JPG, PNG หรือ WebP');
  const id = randomBytes(12).toString('hex');
  await db.query('INSERT INTO images (id, content_type, byte_size, data) VALUES ($1, $2, $3, $4)', [
    id, type, buffer.length, buffer,
  ]);
  return id;
}

export async function deleteImage(db, id) {
  if (id) await db.query('DELETE FROM images WHERE id = $1', [id]);
}

export async function loadImage(db, id) {
  const { rows } = await db.query('SELECT content_type, data FROM images WHERE id = $1', [id]);
  return rows[0] ?? null;
}
