import { readFile } from 'node:fs/promises';
import path from 'node:path';
import express, { Router } from 'express';

const escapeHtml = (text) =>
  text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

/** Search engines and link previews read these before any JavaScript runs. */
export function applyPageMeta(html, { title, description, isIndexed }, address) {
  const property = (name, content) =>
    content ? `<meta property="og:${name}" content="${escapeHtml(content)}" />` : '';
  const tags = [
    isIndexed ? '' : '<meta name="robots" content="noindex" />',
    address ? `<link rel="canonical" href="${escapeHtml(address)}" />` : '',
    property('title', title),
    property('description', description),
    property('url', address),
    property('type', 'website'),
  ];
  return html
    .replace(/<title>[^<]*<\/title>/, () => `<title>${escapeHtml(title)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
      () =>
        `<meta name="description" content="${escapeHtml(description)}" />${tags.join('')}`,
    );
}

/**
 * Serves the built React app, for hosting where Node.js handles all traffic (no Nginx).
 * Only the build folder is exposed; private documents live in STORAGE_ROOT.
 * getPageMeta(path) may resolve to the title and description of a page kept in the database, or to
 * null when that page does not exist. The app then says so, and the status tells search engines.
 * origin: where the website is, such as https://example.com
 */
export function serveFrontend(directory, { getPageMeta = async () => undefined, origin = '' } = {}) {
  const router = Router();

  // Vite puts a content hash in these file names, so they can be cached permanently.
  router.use(
    '/assets',
    express.static(path.join(directory, 'assets'), {
      immutable: true,
      maxAge: '1y',
      fallthrough: false,
    }),
  );
  router.use(express.static(directory, { index: false }));

  // React Router handles every other page URL in the browser.
  router.get('/{*path}', async (req, res, next) => {
    if (!req.accepts('html')) return next();
    res.set('Cache-Control', 'no-cache');

    const meta = await getPageMeta(req.path).catch((error) => {
      console.error(error);
      return undefined;
    });
    if (meta === null) res.status(404);
    if (!meta) return res.sendFile('index.html', { root: directory });
    const html = await readFile(path.join(directory, 'index.html'), 'utf8');
    return res.type('html').send(applyPageMeta(html, meta, origin + req.path.replace(/\/$/, '')));
  });

  return router;
}
