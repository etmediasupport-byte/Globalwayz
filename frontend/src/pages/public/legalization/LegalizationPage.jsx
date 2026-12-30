import { LoadingScreen } from '../../../components/common/LoadingScreen.jsx';
import { FeaturedServices, ServiceList } from '../../../components/legalization/ServiceList.jsx';
import { DestinationList } from '../../../components/legalization/DestinationList.jsx';
import { LoadError } from '../../../components/ui/LoadError.jsx';
import { PATHS } from '../../../constants/paths.js';
import { useLegalizationOverview } from '../../../hooks/useLegalizationOverview.js';
import { usePageMeta } from '../../../hooks/usePageMeta.js';
import { buildCatalogue } from '../../../utils/catalogue.js';
import { Faqs, PageSections, Reviews, Steps } from './PageSections.jsx';

function Category({ category, isNested }) {
  const Heading = isNested ? 'h3' : 'h2';
  return (
    <section>
      <Heading className={isNested ? 'text-xl font-bold' : 'text-3xl font-extrabold'}>
        {category.name}
      </Heading>
      {category.description && <p className="mt-2 text-muted">{category.description}</p>}
      <div className="mt-5 space-y-10">
        {category.services.length > 0 && <ServiceList services={category.services} />}
        {category.subcategories.map((subcategory) => (
          <Category key={subcategory.id} category={subcategory} isNested />
        ))}
      </div>
    </section>
  );
}

export default function LegalizationPage() {
  const { data, error, isPending, refetch } = useLegalizationOverview();
  const intro = data?.sections.find(({ type }) => type === 'INTRO');
  const heading = intro?.heading ?? 'Document legalization';
  usePageMeta(data?.meta ?? { title: `${heading} | Globalwayz` });

  if (isPending) return <LoadingScreen />;
  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-20">
        <LoadError title="This page could not be loaded" error={error} onRetry={refetch} />
      </div>
    );
  }

  const featured = data.services.filter(({ isFeatured }) => isFeatured);

  return (
    <>
      <div className="bg-primary text-white">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
          <h1 className="max-w-3xl text-4xl font-extrabold tracking-tight sm:text-5xl">
            {heading}
          </h1>
          {intro?.body && (
            <p className="mt-5 max-w-2xl text-lg leading-relaxed whitespace-pre-line text-white/85">
              {intro.body}
            </p>
          )}
        </div>
        <div aria-hidden="true" className="h-1.5 bg-brand" />
      </div>

      <div className="mx-auto max-w-6xl space-y-16 px-5 py-16">
        {data.services.length === 0 && (
          <p className="text-lg text-muted">These services are not available yet.</p>
        )}
        {featured.length > 0 && (
          <section aria-label="Featured services">
            <FeaturedServices services={featured} />
          </section>
        )}
        {buildCatalogue(data.categories, data.services).map((category) => (
          <Category key={category.id} category={category} />
        ))}
        {data.destinations?.length > 0 && (
          <section>
            <h2 className="mb-5 text-3xl font-extrabold">Choose your destination</h2>
            <DestinationList
              destinations={data.destinations.map((country) => ({
                ...country,
                to: `${PATHS.DESTINATIONS}/${country.slug}`,
              }))}
            />
          </section>
        )}
        <PageSections sections={data.sections.filter((section) => section !== intro)} />
        <Steps steps={data.steps} />
        <Faqs faqs={data.faqs} />
        <Reviews reviews={data.reviews} />
      </div>
    </>
  );
}
