import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LoadingScreen } from '../common/LoadingScreen.jsx';
import { LoadError } from '../ui/LoadError.jsx';
import { NotFoundPage } from '../../pages/errors/NotFoundPage.jsx';
import { SectionRenderer } from './SectionRenderer.jsx';

/** query: resolves to a page. toData: servicePageData or placePageData. */
export function SectionPage({ query: { data: page, error, isPending, refetch }, toData }) {
  if (isPending) return <LoadingScreen />;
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
      <div className="mx-auto max-w-6xl px-5 pt-5 pb-1">
        <Link
          to={data.back.to}
          className="inline-flex min-h-11 items-center gap-2 font-medium hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-5" />
          {data.back.label}
        </Link>
      </div>
      <SectionRenderer sections={page.pageSections} data={data} />
    </>
  );
}
