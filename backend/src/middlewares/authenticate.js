import { SESSION_COOKIE } from '../config/cookies.js';
import { permissionsFor } from '../constants/permissions.js';
import { getSessionUser } from '../modules/auth/auth.service.js';
import { AppError } from '../utils/AppError.js';

/** Sets req.user, with the permissions of its role, from the session cookie, or rejects the request. */
export async function authenticate(req, res, next) {
  const user = await getSessionUser(req.cookies?.[SESSION_COOKIE]);
  if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Authentication is required');
  req.user = { ...user, permissions: permissionsFor(user.role) };
  next();
}
