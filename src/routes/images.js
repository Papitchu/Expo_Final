import { Router } from 'express';
import { query } from '../db.js';
import { wrap } from '../http.js';
import { loadImage } from '../services/images.js';

export const imagesRouter = Router();

// Public: <img> tags request these. Ids are random and change when a photo is replaced,
// so each URL is cached for a year (browsers and Vercel's CDN).
imagesRouter.get('/:id', wrap(async (req, res) => {
  if (!/^[a-f0-9]{24}$/.test(req.params.id)) return res.status(404).json({ error: 'ไม่พบรูปภาพ' });
  const image = await loadImage({ query }, req.params.id);
  if (!image) return res.status(404).json({ error: 'ไม่พบรูปภาพ' });
  res.set({
    'Content-Type': image.content_type,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'",
  });
  res.send(image.data);
}));
