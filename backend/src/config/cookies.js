import { env } from './env.js';

export const SESSION_COOKIE = 'gw_session';
export const SESSION_HOURS = 8;

/** Proves an email address to the tracking page. It is not a sign-in. */
export const TRACKING_COOKIE = 'gw_tracking';
export const TRACKING_HOURS = 2;

/** Base options for authentication cookies. Set maxAge and path per cookie. */
export const authCookieOptions = Object.freeze({
  httpOnly: true,
  secure: env.isProduction,
  sameSite: 'lax',
});
