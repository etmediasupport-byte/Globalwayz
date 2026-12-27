import { AppError } from '../utils/AppError.js';

const unauthenticated = () => new AppError(401, 'UNAUTHENTICATED', 'Authentication is required');
const forbidden = () => new AppError(403, 'FORBIDDEN', 'You do not have access to this resource');

/** Allows only the listed roles. Use after authenticate. */
export function authorizeRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(unauthenticated());
    return next(roles.includes(req.user.role) ? undefined : forbidden());
  };
}

/** Requires every listed permission. Use after authenticate. */
export function requirePermissions(...permissions) {
  return (req, res, next) => {
    if (!req.user) return next(unauthenticated());
    const granted = req.user.permissions ?? [];
    return next(permissions.every((item) => granted.includes(item)) ? undefined : forbidden());
  };
}
