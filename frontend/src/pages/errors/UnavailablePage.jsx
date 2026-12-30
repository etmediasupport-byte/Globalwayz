import { CalendarX2 } from 'lucide-react';
import { ButtonLink } from '../../components/ui/ButtonLink.jsx';
import { PATHS } from '../../constants/paths.js';
import { usePageMeta } from '../../hooks/usePageMeta.js';

const META = { title: 'Not available at the moment | Globalwayz' };

/** For a service or place that exists but is not offered now. wider: { to, label } a page that is. */
export function UnavailablePage({ wider }) {
  usePageMeta(META);
  return (
    <section className="mx-auto max-w-2xl px-5 py-20 text-center">
      <CalendarX2 aria-hidden="true" className="mx-auto size-12 text-secondary" strokeWidth={1.5} />
      <h1 className="mt-6 text-3xl font-extrabold sm:text-4xl">Not available at the moment</h1>
      <p className="mt-4 text-lg leading-relaxed text-muted">
        We do not offer this service or place right now. Look at our other services, or ask us and we
        will tell you what is possible.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {wider ? (
          <ButtonLink to={wider.to}>{wider.label}</ButtonLink>
        ) : (
          <ButtonLink to={PATHS.LEGALIZATION}>See all services</ButtonLink>
        )}
        <ButtonLink to={PATHS.CONTACT} variant="outline">
          Contact us
        </ButtonLink>
      </div>
    </section>
  );
}
