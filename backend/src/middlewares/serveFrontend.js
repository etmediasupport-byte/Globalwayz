import { readFile } from 'node:fs/promises';
import path from 'node:path';
import express, { Router } from 'express';

const escapeHtml = (text) =>
  text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

/** Search engines and link previews read these before any JavaScript runs. */
export function applyPageMeta(html, { title, description, isIndexed }) {
  return html
    .replace(/<title>[^<]*<\/title>/, () => `<title>${escapeHtml(title)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
      () =>
        `<meta name="description" content="${escapeHtml(description)}" />${
          isIndexed ? '' : '<meta name="robots" content="noindex" />'
        }`,
    );
}

/**
 * Serves the built React app, for hosting where Node.js handles all traffic (no Nginx).
 * Only the build folder is exposed; private documents live in STORAGE_ROOT.
 * getPageMeta(path) may resolve to the title and description of a page kept in the database.
 */
export function serveFrontend(directory, { getPageMeta = async () => null } = {}) {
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
      return null;
    });
    if (!meta) return res.sendFile('index.html', { root: directory });
    const html = await readFile(path.join(directory, 'index.html'), 'utf8');
    return res.type('html').send(applyPageMeta(html, meta));
  });

  return router;
}
