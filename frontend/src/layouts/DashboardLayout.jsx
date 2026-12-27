import { Link, Outlet } from 'react-router-dom';

/** Shared shell for all four role dashboards. */
export function DashboardLayout({ title, homePath }) {
  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-800">
      <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white p-4 md:block">
        <p className="text-lg font-semibold">Globalwayz</p>
        <nav aria-label="Dashboard" className="mt-6">
          <Link to={homePath}>Dashboard</Link>
        </nav>
      </aside>
      <div className="flex-1">
        <header className="border-b border-slate-200 bg-white px-6 py-4 font-medium">{title}</header>
        <main className="p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
