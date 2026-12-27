import { Link, Outlet } from 'react-router-dom';
import { PATHS } from '../constants/paths.js';

export function AuthLayout() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4">
      <Link to={PATHS.HOME} className="text-lg font-semibold">
        Globalwayz
      </Link>
      <div className="mt-6 w-full max-w-md rounded-lg border border-slate-200 bg-white px-6">
        <Outlet />
      </div>
    </main>
  );
}
