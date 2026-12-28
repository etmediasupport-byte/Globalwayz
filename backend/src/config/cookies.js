import { env } from './env.js';

export const SESSION_COOKIE = 'gw_session';
export const SESSION_HOURS = 8;

/** Base options for authentication cookies. Set maxAge and path per cookie. */
export const authCookieOptions = Object.freeze({
  httpOnly: true,
  secure: env.isProduction,
  sameSite: 'lax',
});
