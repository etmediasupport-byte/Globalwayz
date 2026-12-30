import { Router } from 'express';
import { env } from '../../config/env.js';
import { apiRateLimiter } from '../../middlewares/rateLimiter.js';
import { getSitemapPaths } from '../legalization/legalization.service.js';

// The first allowed origin is the website itself.
const ORIGIN = env.CORS_ORIGINS[0].replace(/\/$/, '');
const PRIVATE = ['/admin', '/partner', '/customer', '/staff', '/page-preview', '/api/'];
// What a sitemap may hold.
const MAX_PAGES = 50_000;

/** What search engines ask for first. */
export const seoRouter = Router();

seoRouter.get('/robots.txt', (req, res) => {
  res
    .type('text/plain')
    .set('Cache-Control', 'public, max-age=3600')
    .send(
      [
        'User-agent: *',
        ...PRIVATE.map((path) => `Disallow: ${path}`),
        '',
        `Sitemap: ${ORIGIN}/sitemap.xml`,
        '',
      ].join('\n'),
    );
});

// Addresses hold only small letters, numbers, hyphens and slashes, so nothing needs escaping.
seoRouter.get('/sitemap.xml', apiRateLimiter, async (req, res) => {
  const urls = (await getSitemapPaths())
    .slice(0, MAX_PAGES)
    .map((path) => `<url><loc>${ORIGIN}${path}</loc></url>`);
  res
    .type('application/xml')
    .set('Cache-Control', 'public, max-age=3600')
    .send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
    );
});
