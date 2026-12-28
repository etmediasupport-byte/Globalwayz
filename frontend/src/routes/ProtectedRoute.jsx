import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { LoadingScreen } from '../components/common/LoadingScreen.jsx';
import { PATHS } from '../constants/paths.js';
import { useAuth } from '../hooks/useAuth.js';

/**
 * Controls navigation only. The backend must authorize every request itself.
 * Pass signInPage to show it in place instead of redirecting to the general login.
 */
export function ProtectedRoute({ allowedRoles, signInPage }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <LoadingScreen />;
  if (!user) {
    return signInPage ?? <Navigate to={PATHS.LOGIN} replace state={{ from: location }} />;
  }
  if (!allowedRoles.includes(user.role)) return <Navigate to={PATHS.UNAUTHORIZED} replace />;

  return <Outlet />;
}
