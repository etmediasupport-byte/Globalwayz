import { toast } from 'sonner';
import { RecordForm } from '../../../components/forms/RecordForm.jsx';
import { Modal } from '../../../components/modals/Modal.jsx';
import { createMappings } from '../../../services/legalizationService.js';
import { useRefresh } from './useLegalization.js';

const checklist = (name, label, options, noneLabel, extra) => ({
  name,
  label,
  kind: 'checklist',
  options,
  noneLabel,
  filterOption: ({ isActive }) => isActive,
  ...extra,
});

const FIELDS = [
  checklist('serviceIds', 'Services', 'services', 'choose at least one'),
  checklist('countryIds', 'Destination countries', 'countries', 'choose at least one', {
    hint: 'Where the documents will be used. Only active countries are listed.',
  }),
  { name: 'originHeading', label: 'Where the documents were issued', kind: 'heading' },
  checklist('originCountryIds', 'Issuing countries', 'countries', 'any country'),
  checklist('stateIds', 'Issuing states', 'states', 'the whole country', {
    filterOption: ({ isActive, countryId }, { originCountryIds }) =>
      isActive && originCountryIds.includes(countryId),
    showIf: ({ originCountryIds }) => originCountryIds.length > 0,
    hint: 'When you choose states, only those are mapped, not the rest of their country.',
  }),
  checklist('cityIds', 'Issuing cities', 'cities', 'the whole state', {
    filterOption: ({ isActive, stateId }, { stateIds }) => isActive && stateIds.includes(stateId),
    showIf: ({ stateIds }) => stateIds.length > 0,
    hint: 'When you choose cities, only those are mapped, not the rest of their state.',
  }),
  { name: 'limitsHeading', label: 'Limits', kind: 'heading' },
  checklist('visaCategoryIds', 'Visa categories', 'visaCategories', 'any'),
  {
    name: 'isPublished',
    label: 'Publish them now',
    kind: 'checkbox',
    hint: 'Otherwise they are added as drafts.',
  },
];

/** Adds every combination of the chosen services, destinations and issuing places. */
export function BulkMapping({ serviceId, references, onClose }) {
  const refresh = useRefresh();
  const save = async (values) => {
    const { created, existing } = await createMappings(values);
    toast.success(`Added ${created}${existing ? `, and ${existing} already existed` : ''}`);
    onClose();
    await refresh();
  };
  return (
    <Modal title="Map in bulk" onClose={onClose}>
      <p className="mb-5 text-muted">
        Every chosen service is combined with every destination and every issuing place.
      </p>
      <RecordForm
        fields={FIELDS}
        values={serviceId ? { serviceIds: [serviceId] } : undefined}
        optionsFor={({ options = [] }) => references[options] ?? []}
        saveLabel="Add combinations"
        onSave={save}
        onCancel={onClose}
      />
    </Modal>
  );
}
