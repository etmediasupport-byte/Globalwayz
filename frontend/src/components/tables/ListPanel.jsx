import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useDeferredValue, useEffect, useState } from 'react';
import { CONTROL } from '../forms/controlStyles.js';
import { Button } from '../ui/Button.jsx';
import { LoadError } from '../ui/LoadError.jsx';
import { EmptyState } from '../ui/Panel.jsx';
import { DataTable } from './DataTable.jsx';

function Filter({ label, kind, options, value, onChange }) {
  if (kind === 'date') {
    return (
      <label className="flex items-center gap-2 text-muted">
        {label}
        <input
          type="date"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={`${CONTROL} w-auto! text-primary`}
        />
      </label>
    );
  }
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={`${CONTROL} sm:max-w-60`}
    >
      <option value="">{label}: all</option>
      {options.map((option) => (
        <option key={option.id} value={option.id}>
          {option.name}
        </option>
      ))}
    </select>
  );
}

// What was searched for in a list, until the page is loaded again. It can have names of customers, so
// it is not kept in the address or the browser.
const remembered = new Map();
const NOTHING = { search: '', chosen: {}, page: 1 };

/**
 * A searchable, filterable list with pages. fetchPage(params, { signal }) resolves to
 * { items, page, pageCount, total }.
 * filters: [{ name, label, options: [{ id, name }] }], or { name, label, kind: 'date' }; each name
 * is sent as a parameter.
 * action: a button beside the title, or a function that makes it from the parameters.
 * rememberAs: a name under which the filters are kept while another page is shown.
 * bulk: { actions: [{ id, label }], onRun(ids, action), nameOf(row), isBusy } adds row selection.
 */
export function ListPanel({
  title,
  intro,
  action,
  queryKey,
  fetchPage,
  hasSearch = true,
  searchHint = 'Search',
  filters = [],
  columns,
  renderActions,
  emptyText,
  bulk,
  rememberAs,
}) {
  const [start] = useState(() => remembered.get(rememberAs) ?? NOTHING);
  const [search, setSearch] = useState(start.search);
  const [chosen, setChosen] = useState(start.chosen);
  const [page, setPage] = useState(start.page);
  const [selected, setSelected] = useState([]);

  const params = { ...chosen, q: useDeferredValue(search) || undefined, page };
  const { data, error, isPending, refetch } = useQuery({
    queryKey: [...queryKey, params],
    queryFn: ({ signal }) => fetchPage(params, { signal }),
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    if (rememberAs) remembered.set(rememberAs, { search, chosen, page });
  }, [rememberAs, search, chosen, page]);

  // The last item of a page may have been archived or deleted.
  if (data && page > data.pageCount) setPage(data.pageCount);

  if (error) {
    return <LoadError title={`${title} could not be loaded`} error={error} onRetry={refetch} />;
  }

  // Only rows that can be seen are changed.
  const selectedIds = selected.filter((id) => data?.items.some((item) => item.id === id));

  const isFiltered = Boolean(search || Object.values(chosen).some(Boolean));
  return (
    <section className="rounded-xl border border-line bg-white">
      <div className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">
            {title}
            {data && <span className="ml-2 text-base font-medium text-muted">{data.total}</span>}
          </h2>
          {typeof action === 'function' ? action(params) : action}
        </div>
        {intro && <p className="max-w-3xl text-muted">{intro}</p>}
        <div className="flex flex-wrap gap-3">
          {hasSearch && (
            <input
              type="search"
              aria-label={`Search ${title.toLowerCase()}`}
              placeholder={searchHint}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              className={`${CONTROL} sm:max-w-72`}
            />
          )}
          {filters.map(({ name, label, kind, options }) => (
            <Filter
              key={name}
              label={label}
              kind={kind}
              options={options}
              value={chosen[name] ?? ''}
              onChange={(value) => {
                setChosen((current) => ({ ...current, [name]: value || undefined }));
                setPage(1);
              }}
            />
          ))}
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-line bg-mist px-4 py-3 sm:px-5">
          <p className="mr-2 font-semibold">{selectedIds.length} selected</p>
          {bulk.actions.map(({ id, label }) => (
            <Button
              key={id}
              variant="outline"
              disabled={bulk.isBusy}
              className="bg-white"
              onClick={() => {
                bulk.onRun(selectedIds, id);
                setSelected([]);
              }}
            >
              {label}
            </Button>
          ))}
        </div>
      )}

      <div className="border-t border-line">
        {isPending && (
          <p role="status" className="p-8 text-center text-muted">
            Loading…
          </p>
        )}
        {data?.items.length === 0 && (
          <EmptyState title={isFiltered ? 'Nothing matches' : 'Nothing here yet'}>
            {isFiltered ? 'Try another search or filter.' : emptyText}
          </EmptyState>
        )}
        {data?.items.length > 0 && (
          <DataTable
            caption={title}
            columns={columns}
            rows={data.items}
            renderActions={renderActions}
            selection={
              bulk && { ids: selectedIds, onChange: setSelected, nameOf: bulk.nameOf }
            }
          />
        )}
      </div>

      {data?.pageCount > 1 && (
        <div className="flex items-center justify-between gap-3 border-t border-line p-4">
          <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <p className="text-muted">
            Page {data.page} of {data.pageCount}
          </p>
          <Button
            variant="outline"
            disabled={page >= data.pageCount}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </section>
  );
}
