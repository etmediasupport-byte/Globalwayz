import { SearchX } from 'lucide-react';
import { ButtonLink } from '../../components/ui/ButtonLink.jsx';
import { PATHS } from '../../constants/paths.js';
import { usePageMeta } from '../../hooks/usePageMeta.js';

const META = { title: 'Page not found | Globalwayz' };

export function NotFoundPage() {
  usePageMeta(META);
  return (
    <section className="mx-auto max-w-2xl px-5 py-20 text-center">
      <SearchX aria-hidden="true" className="mx-auto size-12 text-secondary" strokeWidth={1.5} />
      <h1 className="mt-6 text-3xl font-extrabold sm:text-4xl">Page not found</h1>
      <p className="mt-4 text-lg text-muted">
        The page you are looking for does not exist. The address may be misspelled.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <ButtonLink to={PATHS.HOME}>Back to home</ButtonLink>
        <ButtonLink to={PATHS.LEGALIZATION} variant="outline">
          See all services
        </ButtonLink>
      </div>
    </section>
  );
}
