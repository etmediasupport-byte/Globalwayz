import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { RecordForm } from '../../../components/forms/RecordForm.jsx';
import { LoadError } from '../../../components/ui/LoadError.jsx';
import { PATHS } from '../../../constants/paths.js';
import { getItem, saveItem } from '../../../services/legalizationService.js';
import { copyOf } from './copyOf.js';
import { ResourceManager } from './ResourceManager.jsx';
import { LEGALIZATION_RESOURCES } from './resources.js';
import { LEGALIZATION_KEY, useReferences, useRefresh } from './useLegalization.js';

const LIST_PATH = `${PATHS.ADMIN}/legalization/services`;
const { fields: FIELDS, toValues } = LEGALIZATION_RESOURCES.services;

const TABS = [
  { id: 'details', label: 'Details' },
  { id: 'prices', label: 'Pricing' },
  { id: 'processing-times', label: 'Processing options' },
  { id: 'mappings', label: 'Mapping' },
  {
    id: 'fields',
    label: 'Application form',
    note: 'Only the fields of this service are listed. Fields for all services are in the Application Form Builder.',
  },
  { id: 'sections', label: 'Page content' },
  { id: 'faqs', label: 'FAQs' },
  { id: 'seo', label: 'SEO' },
];

function DetailsForm({ service, values, references }) {
  const navigate = useNavigate();
  const refresh = useRefresh();

  const save = async (formValues) => {
    const saved = await saveItem('services', service?.id ?? null, formValues);
    toast.success('Saved');
    await refresh();
    if (!service) navigate(`${LIST_PATH}/${saved.id}`, { replace: true });
  };

  return (
    <div className="max-w-3xl rounded-xl border border-line bg-white p-5 sm:p-7">
      <RecordForm
        key={service?.updatedAt}
        fields={FIELDS}
        values={values}
        optionsFor={({ options = [] }) =>
          typeof options === 'string' ? references[options] : options
        }
        onSave={save}
        onCancel={() => navigate(LIST_PATH)}
      />
    </div>
  );
}

/** id is "new", or the service to edit. "new?from=<id>" starts from a copy. */
export function ServiceEditor({ id }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const isNew = id === 'new';
  const sourceId = isNew ? searchParams.get('from') : id;

  const references = useReferences();
  const source = useQuery({
    queryKey: [...LEGALIZATION_KEY, 'services', 'item', sourceId],
    queryFn: ({ signal }) => getItem('services', sourceId, { signal }),
    enabled: Boolean(sourceId),
  });

  const error = references.error ?? source.error;
  const isReady = references.data && (!sourceId || source.data);
  const service = isNew ? null : source.data;
  const tab = TABS.find((item) => item.id === searchParams.get('tab')) ?? TABS[0];
  const sourceValues = source.data && toValues(source.data);

  return (
    <>
      <Link
        to={LIST_PATH}
        className="inline-flex min-h-11 items-center gap-2 font-medium hover:underline"
      >
        <ArrowLeft aria-hidden="true" className="size-5" />
        All Services
      </Link>
      <div className="mt-1 mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h1 className="text-3xl font-extrabold tracking-tight text-primary">
          {isNew ? 'New service' : (service?.name ?? 'Service')}
        </h1>
        {service?.isPublished && service.isActive && (
          <a
            href={`${PATHS.LEGALIZATION}/${service.slug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 font-semibold hover:underline"
          >
            View on the website
            <ExternalLink aria-hidden="true" className="size-4" />
          </a>
        )}
      </div>

      {error && (
        <LoadError
          title="The service could not be loaded"
          error={error}
          onRetry={() => Promise.all([references.refetch(), sourceId && source.refetch()])}
        />
      )}
      {!error && !isReady && <p role="status">Loading…</p>}

      {isReady && !isNew && (
        <div className="mb-5 flex flex-wrap gap-2">
          {TABS.map(({ id: tabId, label }) => (
            <button
              key={tabId}
              type="button"
              aria-pressed={tabId === tab.id}
              onClick={() => setSearchParams({ tab: tabId })}
              className="min-h-11 rounded-lg border border-line bg-white px-4 font-medium transition-colors hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-white"
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {isReady && isNew && (
        <p className="mb-5 max-w-3xl text-muted">
          After the first save you can add its prices, processing options, form, page content and SEO.
        </p>
      )}
      {isReady && (isNew || tab.id === 'details') && (
        <DetailsForm
          service={service}
          values={isNew && sourceValues ? copyOf(sourceValues, FIELDS) : sourceValues}
          references={references.data}
        />
      )}
      {isReady && !isNew && tab.id !== 'details' && (
        <>
          {tab.note && <p className="mb-4 max-w-3xl text-muted">{tab.note}</p>}
          <ResourceManager
            key={tab.id}
            name={tab.id}
            resource={LEGALIZATION_RESOURCES[tab.id]}
            serviceId={id}
          />
        </>
      )}
    </>
  );
}
