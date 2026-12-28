import { LogOut, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Outlet, ScrollRestoration } from 'react-router-dom';
import { toast } from 'sonner';
import { Logo } from '../components/common/Logo.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { DashboardNav } from './DashboardNav.jsx';

/** Shared shell for all four role dashboards. */
export function DashboardLayout({ title, homePath, sections = [] }) {
  const { user, logout } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      toast.error(`Could not sign out: ${error.message}`);
    }
  };

  return (
    <div className="flex min-h-screen bg-mist">
      <title>{`${title} | Globalwayz`}</title>
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 overflow-y-auto border-r border-line bg-white px-4 py-5 lg:block">
        <Logo className="h-10" />
        <DashboardNav homePath={homePath} sections={sections} className="mt-8" />
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 border-b border-line bg-white">
          <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-8">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-expanded={isMenuOpen}
                aria-controls="dashboard-menu"
                aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
                onClick={() => setIsMenuOpen((open) => !open)}
                className="-ml-2 flex size-11 items-center justify-center text-primary lg:hidden"
              >
                {isMenuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
              </button>
              <p className="font-display text-lg font-bold text-primary">{title}</p>
            </div>
            <div className="flex items-center gap-5">
              <span className="hidden text-muted md:inline">{user.email}</span>
              <button
                type="button"
                onClick={handleLogout}
                className="flex min-h-11 items-center gap-2 font-semibold text-primary hover:underline"
              >
                <LogOut aria-hidden="true" className="size-5" />
                Sign out
              </button>
            </div>
          </div>
          {isMenuOpen && (
            <div
              id="dashboard-menu"
              className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-line p-4 lg:hidden"
            >
              <DashboardNav
                homePath={homePath}
                sections={sections}
                onNavigate={() => setIsMenuOpen(false)}
              />
            </div>
          )}
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-8">
          <Outlet />
        </main>
      </div>
      <ScrollRestoration />
    </div>
  );
}
