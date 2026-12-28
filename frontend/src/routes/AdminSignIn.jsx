import { lazy, Suspense } from 'react';
import { LoadingScreen } from '../components/common/LoadingScreen.jsx';

const AdminLoginPage = lazy(async () => ({
  default: (await import('../pages/admin/AdminLoginPage.jsx')).AdminLoginPage,
}));

export function AdminSignIn() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <AdminLoginPage />
    </Suspense>
  );
}
