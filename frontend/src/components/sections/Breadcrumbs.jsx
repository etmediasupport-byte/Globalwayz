import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

/** trail: [{ label, to }], from the home page to this one. The last one is where the visitor is. */
export function Breadcrumbs({ trail }) {
  return (
    <nav aria-label="Breadcrumb" className="mx-auto max-w-6xl px-5 py-3">
      <ol className="flex flex-wrap items-center gap-x-1.5">
        {trail.map(({ label, to }, index) => {
          const isLast = index === trail.length - 1;
          return (
            <li key={to ?? label} className="flex min-w-0 items-center gap-1.5">
              {index > 0 && <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted" />}
              {isLast ? (
                <span aria-current="page" className="py-2 font-semibold break-words">
                  {label}
                </span>
              ) : (
                <Link to={to} className="inline-block py-2 text-muted hover:text-primary hover:underline">
                  {label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
