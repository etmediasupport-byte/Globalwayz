import { LayoutDashboard, LogOut } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { toast } from 'sonner';
import { Logo } from '../components/common/Logo.jsx';
import { useAuth } from '../hooks/useAuth.js';

/** Shared shell for all four role dashboards. */
export function DashboardLayout({ title, homePath }) {
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      toast.error(`Could not sign out: ${error.message}`);
    }
  };

  return (
    <div className="flex min-h-screen bg-mist">
      <aside className="hidden w-64 shrink-0 border-r border-accent/40 bg-white p-5 lg:block">
        <Logo className="h-11" />
        <nav aria-label="Dashboard" className="mt-10">
          <NavLink
            to={homePath}
            end
            className="flex min-h-11 items-center gap-3 rounded-lg px-4 font-semibold aria-[current=page]:bg-primary aria-[current=page]:text-white"
          >
            <LayoutDashboard aria-hidden="true" className="size-5" />
            Dashboard
          </NavLink>
        </nav>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex min-h-18 items-center justify-between gap-4 border-b border-accent/40 bg-white px-5 sm:px-8">
          <p className="font-display text-lg font-bold text-primary">{title}</p>
          <div className="flex items-center gap-5">
            <span className="hidden text-muted sm:inline">{user.email}</span>
            <button
              type="button"
              onClick={handleLogout}
              className="flex min-h-11 items-center gap-2 font-semibold text-primary hover:underline"
            >
              <LogOut aria-hidden="true" className="size-5" />
              Sign out
            </button>
          </div>
        </header>
        <main className="p-5 sm:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
