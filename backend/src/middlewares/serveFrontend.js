import path from 'node:path';
import express, { Router } from 'express';

/**
 * Serves the built React app, for hosting where Node.js handles all traffic (no Nginx).
 * Only the build folder is exposed; private documents live in STORAGE_ROOT.
 */
export function serveFrontend(directory) {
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
  router.get('/{*path}', (req, res, next) => {
    if (!req.accepts('html')) return next();
    res.set('Cache-Control', 'no-cache');
    return res.sendFile('index.html', { root: directory });
  });

  return router;
}
