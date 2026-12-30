import { useQuery } from '@tanstack/react-query';
import { RecordForm } from '../../../components/forms/RecordForm.jsx';
import { LoadError } from '../../../components/ui/LoadError.jsx';
import { EmptyState, Panel } from '../../../components/ui/Panel.jsx';
import { getFormFields } from '../../../services/legalizationService.js';
import { toAnswerFields } from '../../../utils/answerFields.js';
import { LEGALIZATION_KEY, useReferences } from './useLegalization.js';

const select = (name, label, options, extra) => ({
  name,
  label,
  kind: 'select',
  options,
  emptyLabel: 'Not chosen',
  filterOption: ({ isActive }) => isActive !== false,
  ...extra,
});
const CHOICES = [
  select('serviceId', 'Service', 'services', {
    hint: 'Choose a service and places to see the fields and options for them.',
  }),
  select('countryId', 'Destination country', 'countries'),
  select('originCountryId', 'Issuing country', 'countries'),
  select('stateId', 'Issuing state', 'states', {
    filterOption: (state, { originCountryId }) =>
      state.isActive !== false && state.countryId === originCountryId,
    showIf: ({ originCountryId }) => Boolean(originCountryId),
  }),
  { name: 'fieldsHeading', label: 'Fields', kind: 'heading' },
];

export function FormPreview() {
  const references = useReferences();
  const { data, error, refetch } = useQuery({
    queryKey: [...LEGALIZATION_KEY, 'form-fields'],
    queryFn: getFormFields,
  });

  if (error) {
    return <LoadError title="The preview could not be loaded" error={error} onRetry={refetch} />;
  }
  return (
    <Panel title="Form preview" className="max-w-xl">
      {data?.length === 0 && (
        <EmptyState title="No active fields yet">Add fields to see the form.</EmptyState>
      )}
      {data?.length > 0 && (
        <RecordForm
          fields={[...CHOICES, ...toAnswerFields(data)]}
          optionsFor={({ options = [] }) =>
            typeof options === 'string' ? (references.data?.[options] ?? []) : options
          }
        />
      )}
    </Panel>
  );
}
