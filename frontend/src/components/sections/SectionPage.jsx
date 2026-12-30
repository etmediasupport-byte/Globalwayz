import { NotFoundPage } from '../../pages/errors/NotFoundPage.jsx';
import { UnavailablePage } from '../../pages/errors/UnavailablePage.jsx';
import { LoadError } from '../ui/LoadError.jsx';
import { Breadcrumbs } from './Breadcrumbs.jsx';
import { PageSkeleton } from './PageSkeleton.jsx';
import { SectionRenderer } from './SectionRenderer.jsx';

/**
 * The page of a service, combination, country, state or city, and what is shown when there is none.
 *
 * query:  resolves to a page
 * toData: servicePageData or placePageData
 * wider:  { to, label } a page to offer when this one is not available
 */
export function SectionPage({ query: { data: page, error, isPending, refetch }, toData, wider }) {
  if (isPending) return <PageSkeleton />;
  if (error?.code === 'PAGE_UNAVAILABLE') return <UnavailablePage wider={wider} />;
  if (error?.status === 404) return <NotFoundPage />;
  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-20">
        <LoadError title="This page could not be loaded" error={error} onRetry={refetch} />
      </div>
    );
  }
  const data = toData(page);
  return (
    <>
      <Breadcrumbs trail={data.trail} />
      <SectionRenderer sections={page.pageSections} data={data} />
    </>
  );
}
