import { Trash2 } from 'lucide-react';
import { useId } from 'react';
import { CONTROL } from '../../../../components/forms/controlStyles.js';
import { IconButton } from '../../../../components/ui/IconButton.jsx';
import { useReferences } from '../useLegalization.js';
import { move } from './sectionList.js';
import { SortableList } from './SortableList.jsx';

/** Services to link to, in the order they are shown. ids: their ids. */
export function ServicesField({ ids, onChange }) {
  const selectId = useId();
  const { data } = useReferences();
  const services = data?.services ?? [];
  const nameOf = (id) => {
    const service = services.find((item) => item.id === id);
    if (service) return service.fullName ?? service.name;
    return data ? 'Deleted service' : 'Loading…';
  };
  return (
    <div>
      <label htmlFor={selectId} className="mb-1.5 block font-semibold">
        Services to link to
      </label>
      <select
        id={selectId}
        value=""
        onChange={(event) => onChange([...ids, event.target.value])}
        className={CONTROL}
      >
        <option value="">Add a service…</option>
        {services
          .filter(({ id }) => !ids.includes(id))
          .map(({ id }) => (
            <option key={id} value={id}>
              {nameOf(id)}
            </option>
          ))}
      </select>
      <p className="mt-1.5 text-sm text-muted">Customers see only the published ones.</p>
      {ids.length > 0 && (
        <SortableList
          label="Services to link to"
          items={ids.map((id) => ({ id }))}
          nameOf={({ id }) => nameOf(id)}
          onMove={(from, to) => onChange(move(ids, from, to))}
          className="mt-3 space-y-2"
          rowClassName={() => 'rounded-lg border border-line bg-white'}
        >
          {({ id }, index, handle) => (
            <div className="flex items-center p-1">
              {handle}
              <span className="min-w-0 flex-1 truncate px-2 font-medium">{nameOf(id)}</span>
              <IconButton
                label={`Remove ${nameOf(id)}`}
                icon={Trash2}
                onClick={() => onChange(ids.filter((item) => item !== id))}
              />
            </div>
          )}
        </SortableList>
      )}
    </div>
  );
}
