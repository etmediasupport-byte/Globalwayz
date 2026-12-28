import { authCookieOptions, SESSION_COOKIE, SESSION_HOURS } from '../../config/cookies.js';
import * as authService from './auth.service.js';

export async function login(req, res) {
  const { token, user } = await authService.login(req.validated.body);
  res.cookie(SESSION_COOKIE, token, {
    ...authCookieOptions,
    maxAge: SESSION_HOURS * 60 * 60 * 1000,
  });
  res.json({ success: true, user });
}

export function logout(req, res) {
  res.clearCookie(SESSION_COOKIE, authCookieOptions);
  res.json({ success: true });
}

/** Returns user: null when signed out, so the app can check without causing an error. */
export async function session(req, res) {
  const user = await authService.getSessionUser(req.cookies[SESSION_COOKIE]);
  res.set('Cache-Control', 'no-store');
  res.json({ success: true, user });
}
