import { env } from '../config/env.js';

/** The first allowed origin is the website itself. */
export const WEBSITE = env.CORS_ORIGINS[0].replace(/\/$/, '');
