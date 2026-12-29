/** rows: [label, value] pairs. Empty values are shown as "Not set". */
export function DetailList({ rows }) {
  return (
    <dl>
      {rows.map(([label, value], index) => (
        <div
          key={index}
          className="grid gap-x-6 gap-y-0.5 border-t border-line py-3 first:border-t-0 sm:grid-cols-[11rem_1fr]"
        >
          <dt className="text-muted">{label}</dt>
          <dd className="font-medium wrap-anywhere whitespace-pre-line">
            {value === null || value === undefined || value === '' ? (
              <span className="font-normal text-muted">Not set</span>
            ) : (
              value
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
