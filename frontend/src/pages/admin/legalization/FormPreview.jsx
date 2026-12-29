import { useQuery } from '@tanstack/react-query';
import { RecordForm } from '../../../components/forms/RecordForm.jsx';
import { LoadError } from '../../../components/ui/LoadError.jsx';
import { EmptyState, Panel } from '../../../components/ui/Panel.jsx';
import { getFormFields } from '../../../services/legalizationService.js';
import { toAnswerFields } from './applicationFields.js';
import { LEGALIZATION_KEY, useReferences } from './useLegalization.js';

const SERVICE = { name: 'serviceId', label: 'Service', kind: 'select', options: 'services' };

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
          fields={[
            { ...SERVICE, hint: 'Choose a service to include its own fields.' },
            ...toAnswerFields(data),
          ]}
          optionsFor={({ options = [] }) =>
            typeof options === 'string' ? (references.data?.[options] ?? []) : options
          }
        />
      )}
    </Panel>
  );
}
