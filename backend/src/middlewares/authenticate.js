import { AppError } from '../utils/AppError.js';

/**
 * Authentication phase: verify the HTTP-only JWT cookie and set
 * req.user = { id, role, permissions, partnerId }.
 * Until then every request is rejected, so a protected route cannot be exposed by accident.
 */
export function authenticate(req, res, next) {
  next(new AppError(401, 'UNAUTHENTICATED', 'Authentication is required'));
}
