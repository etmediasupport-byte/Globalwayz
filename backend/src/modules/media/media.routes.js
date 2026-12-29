import express, { Router } from 'express';
import { PUBLIC_IMAGES } from './media.upload.js';

export const mediaRouter = Router();

// Names are random and never reused, so browsers can keep the files permanently.
mediaRouter.use(
  express.static(PUBLIC_IMAGES, {
    immutable: true,
    maxAge: '1y',
    index: false,
    fallthrough: false,
    // In development the website runs on another port.
    setHeaders: (res) => res.set('Cross-Origin-Resource-Policy', 'cross-origin'),
  }),
);
