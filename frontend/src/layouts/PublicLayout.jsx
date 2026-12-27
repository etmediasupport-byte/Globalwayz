import { Link, Outlet } from 'react-router-dom';
import { PATHS } from '../constants/paths.js';

export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-800">
      <header className="border-b border-slate-200">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link to={PATHS.HOME} className="text-lg font-semibold">
            Globalwayz
          </Link>
          <div className="flex gap-4">
            <Link to={PATHS.LOGIN}>Login</Link>
            <Link to={PATHS.REGISTER}>Register</Link>
          </div>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4">
        <Outlet />
      </main>
    </div>
  );
}
