import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { CONTROL } from '../../../components/forms/controlStyles.js';
import { Badge } from '../../../components/ui/Badge.jsx';
import { LoadError } from '../../../components/ui/LoadError.jsx';
import { EmptyState, Panel } from '../../../components/ui/Panel.jsx';
import { ToggleButton } from '../../../components/ui/ToggleButton.jsx';
import { reorderMenuRecords, updateMenuRecord } from '../../../services/navigationService.js';
import { SortableList } from '../legalization/pageEditor/SortableList.jsx';
import { useChange } from '../legalization/useLegalization.js';
import { RECORDS_KEY, statusOf, useMenuRecords } from './useMenuRecords.js';

const KINDS = [
  { id: 'categories', name: 'Categories' },
  { id: 'services', name: 'Services' },
  { id: 'countries', name: 'Countries' },
  { id: 'states', name: 'States' },
];

/** Lists with a title of their own: services by category, states by country. */
function groupsOf(kind, records) {
  const [parents, key] =
    { services: [records.categories, 'categoryId'], states: [records.countries, 'countryId'] }[
      kind
    ] ?? [];
  if (!parents) return [{ id: 'all', rows: records[kind] }];
  return parents
    .map(({ id, name }) => ({
      id,
      title: name,
      rows: records[kind].filter((record) => record[key] === id),
    }))
    .filter(({ rows }) => rows.length > 0);
}

function Row({ record, handle, onSave }) {
  const { name, navLabel, showInNav } = record;
  const [label, setLabel] = useState(navLabel ?? '');
  const status = statusOf(record);
  const saveLabel = () => {
    if (label.trim() !== (navLabel ?? '')) onSave(record, { navLabel: label.trim() });
  };
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-line py-1 pr-3 pl-1">
      {handle}
      <span className="min-w-40 flex-1 font-medium break-words">
        {name} {status && <Badge tone="quiet">{status}</Badge>}
      </span>
      <input
        aria-label={`Menu label of ${name}`}
        placeholder={name}
        maxLength={60}
        value={label}
        onChange={(event) => setLabel(event.target.value)}
        onBlur={saveLabel}
        onKeyDown={({ key }) => key === 'Enter' && saveLabel()}
        className={`${CONTROL} max-w-60`}
      />
      <label className="flex min-h-11 items-center gap-2">
        <input
          type="checkbox"
          aria-label={`Show ${name} in the menus`}
          checked={showInNav}
          onChange={(event) => onSave(record, { showInNav: event.target.checked })}
          className="size-5 accent-primary"
        />
        In the menus
      </label>
    </div>
  );
}

/** Rows with the same parent can be put in order. Nested ones are under their parent. */
function RecordList({ rows, parentId, label, onMove, onSave }) {
  const ids = new Set(rows.map(({ id }) => id));
  const level = rows.filter((row) =>
    parentId ? row.parentId === parentId : !ids.has(row.parentId),
  );
  if (level.length === 0) return null;
  return (
    <SortableList
      items={level}
      label={label}
      nameOf={({ name }) => name}
      onMove={(from, to) => {
        const next = [...level];
        next.splice(to, 0, ...next.splice(from, 1));
        onMove(next.map(({ id }) => id));
      }}
      className="space-y-2"
      rowClassName={() => 'rounded-lg bg-white'}
    >
      {(record, index, handle) => (
        <>
          <Row record={record} handle={handle} onSave={onSave} />
          {rows.some((row) => row.parentId === record.id) && (
            <div className="mt-2 ml-5 border-l-2 border-line pl-3">
              <RecordList
                rows={rows}
                parentId={record.id}
                label={`Inside ${record.name}`}
                onMove={onMove}
                onSave={onSave}
              />
            </div>
          )}
        </>
      )}
    </SortableList>
  );
}

/** What the automatic lists of the menus show, under which text and in which order. */
export function MenuRecords() {
  const queryClient = useQueryClient();
  const { data, error, refetch } = useMenuRecords();
  const [kind, setKind] = useState('categories');
  // Shown at once. If saving fails, loading again puts the old values back.
  const show = (change) =>
    queryClient.setQueryData(RECORDS_KEY, (current) => ({
      ...current,
      [kind]: change(current[kind]),
    }));
  const options = { onSettled: () => queryClient.invalidateQueries({ queryKey: RECORDS_KEY }) };
  const update = useChange(({ id, values }) => updateMenuRecord(kind, id, values), options);
  const order = useChange(({ ids }) => reorderMenuRecords(kind, ids), options);

  const save = ({ id, showInNav, navLabel }, change) => {
    show((rows) => rows.map((row) => (row.id === id ? { ...row, ...change } : row)));
    update.mutate({
      id,
      values: { showInNav, navLabel: navLabel ?? '', ...change },
      message: 'Saved',
    });
  };
  const move = (ids) => {
    show((rows) => {
      const moved = ids.map((id) => rows.find((row) => row.id === id));
      return [...moved, ...rows.filter(({ id }) => !ids.includes(id))];
    });
    order.mutate({ ids, message: 'Order saved' });
  };

  return (
    <>
      <p className="mb-4 max-w-3xl text-muted">
        These are used wherever a menu lists services or places by itself. Changes are saved at once.
        Drafts and inactive ones are hidden from visitors in any case. The order is also used on the
        other pages of the website.
      </p>
      <div className="mb-5 flex flex-wrap gap-2">
        {KINDS.map(({ id, name }) => (
          <ToggleButton key={id} isOn={id === kind} onClick={() => setKind(id)}>
            {name}
          </ToggleButton>
        ))}
      </div>
      {error && !data && (
        <LoadError title="The list could not be loaded" error={error} onRetry={refetch} />
      )}
      {!error && !data && <p role="status">Loading…</p>}
      {data && (
        <div className="space-y-5">
          {groupsOf(kind, data).map(({ id, title, rows }) => (
            <Panel key={id} title={title ?? KINDS.find((item) => item.id === kind).name}>
              {rows.length === 0 && <EmptyState title="Nothing here yet" />}
              <RecordList
                rows={rows}
                label={title ?? 'All'}
                onMove={move}
                onSave={save}
              />
            </Panel>
          ))}
        </div>
      )}
    </>
  );
}
