import { env } from './env.js';

/** Shared by Express and Socket.IO. Credentials are enabled for HTTP-only auth cookies. */
export const corsOptions = {
  origin: env.CORS_ORIGINS,
  credentials: true,
};
