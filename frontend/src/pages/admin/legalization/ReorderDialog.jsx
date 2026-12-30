import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useState } from 'react';
import { Modal } from '../../../components/modals/Modal.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { IconButton } from '../../../components/ui/IconButton.jsx';
import { LoadError } from '../../../components/ui/LoadError.jsx';
import { listItems, reorderItems } from '../../../services/legalizationService.js';
import { LEGALIZATION_KEY, useChange } from './useLegalization.js';

/** The list is shown in pages, but the order needs all of it. */
async function listAll(name, params, options) {
  const all = [];
  for (let page = 1; ; page += 1) {
    const { items, total } = await listItems(name, { ...params, page }, options);
    all.push(...items);
    if (items.length === 0 || all.length >= total) return all;
  }
}

/** Puts all items of a list in order. params: what limits the list, such as { parentId }. */
export function ReorderDialog({ name, title, params, nameOf, onClose }) {
  const { data, error, refetch } = useQuery({
    queryKey: [...LEGALIZATION_KEY, name, 'order', params],
    queryFn: ({ signal }) => listAll(name, params, { signal }),
    staleTime: Infinity,
    gcTime: 0,
  });
  const [changed, setChanged] = useState(null);
  const [moved, setMoved] = useState('');
  const save = useChange(async ({ ids }) => {
    await reorderItems(name, ids);
    onClose();
  });
  const rows = changed ?? data ?? [];
  const move = (index, step) => {
    const next = [...rows];
    const [row] = next.splice(index, 1);
    next.splice(index + step, 0, row);
    setChanged(next);
    setMoved(`${nameOf(row)} is now number ${index + step + 1} of ${rows.length}`);
  };

  return (
    <Modal title={title} onClose={onClose}>
      {error && <LoadError title="The list could not be loaded" error={error} onRetry={refetch} />}
      {!error && !data && <p role="status">Loading…</p>}
      {data && (
        <>
          <ol className="divide-y divide-line rounded-lg border border-line">
            {rows.map((row, index) => (
              <li key={row.id} className="flex items-center gap-2 py-1 pr-1 pl-4">
                <span className="min-w-0 flex-1 break-words">{nameOf(row)}</span>
                <IconButton
                  icon={ArrowUp}
                  label={`Move ${nameOf(row)} up`}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                />
                <IconButton
                  icon={ArrowDown}
                  label={`Move ${nameOf(row)} down`}
                  disabled={index === rows.length - 1}
                  onClick={() => move(index, 1)}
                />
              </li>
            ))}
          </ol>
          <p role="status" className="sr-only">
            {moved}
          </p>
          <div className="mt-5 flex justify-end gap-3">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              disabled={!changed || save.isPending}
              onClick={() => save.mutate({ ids: rows.map(({ id }) => id), message: 'Order saved' })}
            >
              Save order
            </Button>
          </div>
        </>
      )}
    </Modal>
  );
}
