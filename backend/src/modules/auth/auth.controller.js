import {
  authCookieOptions,
  SESSION_COOKIE,
  SESSION_HOURS,
  TRACKING_COOKIE,
  TRACKING_HOURS,
} from '../../config/cookies.js';
import * as authService from './auth.service.js';
import * as customers from './customers.service.js';

const HOUR = 60 * 60 * 1000;

function sendSession(res, { token, user }) {
  res.cookie(SESSION_COOKIE, token, { ...authCookieOptions, maxAge: SESSION_HOURS * HOUR });
  res.json({ success: true, user });
}

export async function login(req, res) {
  sendSession(res, await authService.login(req.validated.body));
}

export async function register(req, res) {
  sendSession(res, await customers.register(req.validated.body));
}

export async function sendCode(req, res) {
  await customers.sendCode(req.validated.body.email);
  res.status(202).json({ success: true });
}

export async function startTracking(req, res) {
  const token = await customers.startTracking(req.validated.body);
  res.cookie(TRACKING_COOKIE, token, { ...authCookieOptions, maxAge: TRACKING_HOURS * HOUR });
  res.json({ success: true });
}

export function stopTracking(req, res) {
  res.clearCookie(TRACKING_COOKIE, authCookieOptions);
  res.json({ success: true });
}

export function logout(req, res) {
  res.clearCookie(SESSION_COOKIE, authCookieOptions);
  res.clearCookie(TRACKING_COOKIE, authCookieOptions);
  res.json({ success: true });
}

/** Returns user: null when signed out, so the app can check without causing an error. */
export async function session(req, res) {
  const user = await authService.getSessionUser(req.cookies[SESSION_COOKIE]);
  res.set('Cache-Control', 'no-store');
  res.json({ success: true, user });
}
