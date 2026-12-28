import { Outlet } from 'react-router-dom';
import { Logo } from '../components/common/Logo.jsx';

export function AuthLayout() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-mist px-4">
      <div className="w-full max-w-md rounded-2xl bg-white px-6 pt-10">
        <div className="text-center">
          <Logo className="h-14" />
        </div>
        <Outlet />
      </div>
    </main>
  );
}
