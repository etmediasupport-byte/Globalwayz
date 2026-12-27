import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { LoadingScreen } from '../components/common/LoadingScreen.jsx';
import { PATHS } from '../constants/paths.js';
import { useAuth } from '../hooks/useAuth.js';

/** Controls navigation only. The backend must authorize every request itself. */
export function ProtectedRoute({ allowedRoles }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <LoadingScreen />;
  if (!user) return <Navigate to={PATHS.LOGIN} replace state={{ from: location }} />;
  if (!allowedRoles.includes(user.role)) return <Navigate to={PATHS.UNAUTHORIZED} replace />;

  return <Outlet />;
}
