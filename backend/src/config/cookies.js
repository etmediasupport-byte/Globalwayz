import { env } from './env.js';

/** Base options for authentication cookies. Set maxAge and path per cookie. */
export const authCookieOptions = Object.freeze({
  httpOnly: true,
  secure: env.isProduction,
  sameSite: 'lax',
});
