/**
 * Column: { label, render(row) }. The first column names the row.
 * Without renderActions there is no column with buttons.
 * Pass selection ({ ids, onChange, nameOf }) to add a checkbox to each row.
 */
export function DataTable({ caption, columns, rows, renderActions, selection }) {
  const isAllSelected = selection && rows.every(({ id }) => selection.ids.includes(id));
  const toggle = (id) =>
    selection.onChange(
      selection.ids.includes(id)
        ? selection.ids.filter((item) => item !== id)
        : [...selection.ids, id],
    );
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line text-sm text-muted">
            {selection && (
              <th scope="col" className="py-3 pl-4">
                <input
                  type="checkbox"
                  aria-label="Select all on this page"
                  checked={isAllSelected}
                  onChange={() => selection.onChange(isAllSelected ? [] : rows.map(({ id }) => id))}
                  className="block size-5 accent-primary"
                />
              </th>
            )}
            {columns.map(({ label }) => (
              <th key={label} scope="col" className="px-4 py-3 font-medium whitespace-nowrap">
                {label}
              </th>
            ))}
            {renderActions && (
              <th scope="col" className="px-4 py-3">
                <span className="sr-only">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-line last:border-0">
              {selection && (
                <td className="py-3 pl-4">
                  <input
                    type="checkbox"
                    aria-label={`Select ${selection.nameOf(row)}`}
                    checked={selection.ids.includes(row.id)}
                    onChange={() => toggle(row.id)}
                    className="block size-5 accent-primary"
                  />
                </td>
              )}
              {columns.map(({ label, render }, index) =>
                index === 0 ? (
                  <th key={label} scope="row" className="min-w-40 px-4 py-3 font-semibold">
                    {render(row)}
                  </th>
                ) : (
                  <td key={label} className="px-4 py-3">
                    {render(row)}
                  </td>
                ),
              )}
              {renderActions && (
                <td className="px-4 py-2">
                  <div className="flex justify-end gap-1">{renderActions(row)}</div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
