import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { RecordForm } from '../../../components/forms/RecordForm.jsx';
import { ButtonLink } from '../../../components/ui/ButtonLink.jsx';
import { LoadError } from '../../../components/ui/LoadError.jsx';
import { ToggleButton } from '../../../components/ui/ToggleButton.jsx';
import { PATHS } from '../../../constants/paths.js';
import { getItem, saveItem } from '../../../services/legalizationService.js';
import { pageEditorPath } from '../../../utils/pageTarget.js';
import { copyOf } from './copyOf.js';
import { ResourceManager } from './ResourceManager.jsx';
import { LEGALIZATION_RESOURCES } from './resources.js';
import { LEGALIZATION_KEY, useReferences, useRefresh } from './useLegalization.js';

const LIST_PATH = `${PATHS.ADMIN}/legalization/services`;
const { fields: FIELDS, toValues } = LEGALIZATION_RESOURCES.services;

const SHARED =
  'Only those of this service are listed. Without an active one, customers see what is set for its category, or for all services.';
const TABS = [
  { id: 'details', label: 'Details' },
  { id: 'prices', label: 'Pricing rules' },
  {
    id: 'processing-times',
    label: 'Processing times',
    note: 'Change a processing option for this service only. The options themselves are under Processing Time.',
  },
  { id: 'mappings', label: 'Mapping' },
  {
    id: 'fields',
    label: 'Application form',
    note: 'Only the fields of this service are listed. Fields for all services are in the Application Form Builder.',
  },
  { id: 'documents', label: 'Required documents', note: SHARED },
  { id: 'heroes', label: 'Hero content' },
  { id: 'sections', label: 'Detailed content' },
  { id: 'steps', label: 'Process steps', note: SHARED },
  { id: 'faqs', label: 'FAQs', note: SHARED },
  {
    id: 'reviews',
    label: 'Reviews',
    note: 'Without an approved review here, customers see the general ones.',
  },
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
            <ToggleButton
              key={tabId}
              isOn={tabId === tab.id}
              onClick={() => setSearchParams({ tab: tabId })}
            >
              {label}
            </ToggleButton>
          ))}
          <ButtonLink
            variant="outline"
            className="bg-white"
            to={pageEditorPath({ kind: 'SERVICE', serviceId: id })}
          >
            Edit the page
          </ButtonLink>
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
            scope={{ serviceId: id }}
          />
        </>
      )}
    </>
  );
}
