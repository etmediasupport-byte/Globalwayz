import { Outlet, ScrollRestoration } from 'react-router-dom';
import { PublicFooter } from './PublicFooter.jsx';
import { PublicHeader } from './PublicHeader.jsx';

export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-30 focus:bg-white focus:p-4"
      >
        Skip to content
      </a>
      <PublicHeader />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <PublicFooter />
      <ScrollRestoration />
    </div>
  );
}
