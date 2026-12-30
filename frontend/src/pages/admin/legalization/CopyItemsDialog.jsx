import { toast } from 'sonner';
import { RecordForm } from '../../../components/forms/RecordForm.jsx';
import { Modal } from '../../../components/modals/Modal.jsx';
import { copyItems } from '../../../services/legalizationService.js';
import { useRefresh } from './useLegalization.js';

const SERVICES = {
  name: 'serviceIds',
  label: 'Services',
  kind: 'checklist',
  options: 'services',
  noneLabel: 'no single service',
};

/** Copies the ticked items of a resource with hasScope to other services or places. */
export function CopyItemsDialog({ name, resource, ids, optionsFor, onClose }) {
  const refresh = useRefresh();
  const fields = [
    SERVICES,
    ...resource.fields
      .filter(({ name: field }) =>
        ['categoryId', 'countryId', 'originCountryId', 'stateId'].includes(field),
      )
      .map((field) =>
        field.name === 'categoryId'
          ? { ...field, showIf: ({ serviceIds }) => serviceIds.length === 0 }
          : field,
      ),
  ];
  const save = async (values) => {
    const count = await copyItems(name, ids, values);
    toast.success(`Added ${count} inactive ${count === 1 ? 'copy' : 'copies'}`);
    onClose();
    await refresh();
  };
  return (
    <Modal title={`Copy ${ids.length} selected`} onClose={onClose}>
      <p className="mb-5 text-muted">
        Each service you tick gets its own copies. They are inactive until you activate them.
      </p>
      <RecordForm
        fields={fields}
        values={{}}
        optionsFor={optionsFor}
        saveLabel="Copy"
        onSave={save}
        onCancel={onClose}
      />
    </Modal>
  );
}
