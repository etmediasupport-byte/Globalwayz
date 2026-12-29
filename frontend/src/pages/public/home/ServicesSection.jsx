import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { FeaturedServices } from '../../../components/legalization/ServiceList.jsx';
import { PATHS } from '../../../constants/paths.js';
import { useLegalizationOverview } from '../../../hooks/useLegalizationOverview.js';

/** Shown once the admin features a published service. */
export function ServicesSection() {
  const { data } = useLegalizationOverview();
  const featured = data?.services.filter(({ isFeatured }) => isFeatured) ?? [];
  if (featured.length === 0) return null;

  return (
    <section className="border-t border-line bg-mist">
      <div className="mx-auto max-w-6xl px-5 py-20">
        <div className="mb-10 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3">
          <h2 className="text-3xl font-extrabold text-primary sm:text-4xl">
            Document services
          </h2>
          <Link
            to={PATHS.LEGALIZATION}
            className="inline-flex items-center gap-2 font-semibold hover:underline"
          >
            All document services
            <ArrowRight aria-hidden="true" className="size-5" />
          </Link>
        </div>
        <FeaturedServices services={featured} />
      </div>
    </section>
  );
}
