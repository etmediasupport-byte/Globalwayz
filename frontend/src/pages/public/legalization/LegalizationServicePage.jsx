import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { LoadingScreen } from '../../../components/common/LoadingScreen.jsx';
import { LoadError } from '../../../components/ui/LoadError.jsx';
import { PATHS } from '../../../constants/paths.js';
import { ServiceList } from '../../../components/legalization/ServiceList.jsx';
import { PriceCalculator } from '../../../components/legalization/PriceCalculator.jsx';
import { serviceTypeName } from '../../../constants/serviceTypes.js';
import { imageUrl } from '../../../utils/images.js';
import { usePageMeta } from '../../../hooks/usePageMeta.js';
import { getLegalizationQuote, getLegalizationService } from '../../../services/legalizationService.js';
import { NotFoundPage } from '../../errors/NotFoundPage.jsx';
import { EnquiryForm } from './EnquiryForm.jsx';
import { Faqs, PageSections, Reviews } from './PageSections.jsx';

function RequiredDetails({ fields }) {
  if (fields.length === 0) return null;
  return (
    <section className="max-w-3xl">
      <h2 className="text-3xl font-extrabold">What you will need</h2>
      <ul className="mt-6 border-t border-line">
        {fields.map(({ id, label, helpText, isRequired }) => (
          <li key={id} className="border-b border-line py-3.5">
            <p className="font-semibold">
              {label}
              {!isRequired && <span className="font-normal text-muted"> (optional)</span>}
            </p>
            {helpText && <p className="mt-0.5 text-muted">{helpText}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function LegalizationServicePage() {
  const { slug } = useParams();
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['legalization', 'service', slug],
    queryFn: ({ signal }) => getLegalizationService(slug, { signal }),
  });

  usePageMeta(data?.meta);

  if (isPending) return <LoadingScreen />;
  if (error?.status === 404) return <NotFoundPage />;
  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-20">
        <LoadError title="This page could not be loaded" error={error} onRetry={refetch} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:py-16">
      <Link
        to={data.parent ? `${PATHS.LEGALIZATION}/${data.parent.slug}` : PATHS.LEGALIZATION}
        className="inline-flex min-h-11 items-center gap-2 font-medium hover:underline"
      >
        <ArrowLeft aria-hidden="true" className="size-5" />
        {data.parent?.name ?? 'All services'}
      </Link>
      {data.heroImage && (
        <img
          src={imageUrl(data.heroImage)}
          alt=""
          className="mt-4 aspect-3/1 w-full rounded-2xl object-cover"
        />
      )}
      <div className="mt-6 grid items-start gap-12 lg:grid-cols-[1.6fr_1fr] lg:gap-16">
        <div className="space-y-14">
          <div>
            <p className="font-semibold text-secondary">{serviceTypeName(data.type)}</p>
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">{data.name}</h1>
            <p className="mt-5 text-xl leading-relaxed text-muted">{data.summary}</p>
            {data.description && (
              <p className="mt-5 leading-relaxed whitespace-pre-line">{data.description}</p>
            )}
          </div>
          {data.children.length > 0 && (
            <section>
              <h2 className="mb-5 text-3xl font-extrabold">Choose your document</h2>
              <ServiceList services={data.children} />
            </section>
          )}
          <PageSections sections={data.sections} />
          <RequiredDetails fields={data.fields} />
          <Faqs faqs={data.faqs} />
          <Reviews reviews={data.reviews} />
        </div>
        <div key={data.id} className="space-y-6">
          <section className="rounded-xl border border-line bg-mist p-5 sm:p-7">
            <h2 className="mb-5 text-2xl font-bold">Check the price</h2>
            <PriceCalculator
              queryKey={slug}
              fetchQuote={(choices, options) => getLegalizationQuote(slug, choices, options)}
              lists={data}
            />
          </section>
          <EnquiryForm slug={slug} />
        </div>
      </div>
    </div>
  );
}
