import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Field } from '../../../components/forms/Field.jsx';
import { Modal } from '../../../components/modals/Modal.jsx';
import { LoadError } from '../../../components/ui/LoadError.jsx';
import { previewItems } from '../../../services/legalizationService.js';
import { RecordPreview } from './RecordPreview.jsx';
import { LEGALIZATION_KEY } from './useLegalization.js';

const active = (options) => options.filter(({ isActive }) => isActive !== false);

/** Which records of one kind a page shows. serviceId: set when only one service is managed. */
export function PagePreviewDialog({ name, resource, serviceId, references, onClose }) {
  const [place, setPlace] = useState({ serviceId: serviceId ?? '', countryId: '', stateId: '' });
  const [withDrafts, setWithDrafts] = useState(false);
  const field = (key) => ({
    kind: 'select',
    value: place[key],
    onChange: (value) => setPlace((current) => ({ ...current, [key]: value })),
  });
  const params = {
    ...Object.fromEntries(Object.entries(place).filter(([, value]) => value)),
    withDrafts,
  };
  const { data, error, refetch } = useQuery({
    queryKey: [...LEGALIZATION_KEY, name, 'preview', params],
    queryFn: ({ signal }) => previewItems(name, params, { signal }),
    placeholderData: keepPreviousData,
  });

  return (
    <Modal title={`Preview: ${resource.label}`} isWide onClose={onClose}>
      <p className="mb-5 max-w-3xl text-muted">
        Choose a page to see what customers find there. Without a service, this is the page of the
        place, or the main page.
      </p>
      <div className="mb-4 grid gap-4 md:grid-cols-3">
        {!serviceId && (
          <Field
            label="Service"
            emptyLabel="No service"
            options={references.services}
            {...field('serviceId')}
          />
        )}
        <Field
          label="Used in"
          emptyLabel="Any destination"
          options={active(references.countries)}
          {...field('countryId')}
        />
        <Field
          label="Issued in"
          emptyLabel="Any state"
          options={active(references.states).map((state) => ({ ...state, name: state.fullName }))}
          {...field('stateId')}
        />
      </div>
      <Field
        kind="checkbox"
        label={
          resource.hasApproval ? 'Include reviews that wait for approval' : 'Include inactive ones'
        }
        value={withDrafts}
        onChange={setWithDrafts}
      />
      <div className="mt-5" aria-live="polite">
        {error && <LoadError title="The preview could not be loaded" error={error} onRetry={refetch} />}
        {!error && !data && <p role="status">Loading…</p>}
        {!error && data?.length === 0 && (
          <p className="rounded-xl border border-line p-6 text-muted">
            Nothing is published for this page, so customers do not see this section there.
          </p>
        )}
        {!error && data?.length > 0 && <RecordPreview name={name} rows={data} />}
      </div>
    </Modal>
  );
}
