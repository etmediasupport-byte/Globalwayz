import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const TICK = { fill: 'var(--color-muted)', fontSize: 13 };

function ChartTooltip({ active, payload, formatDate, unit }) {
  if (!active || !payload?.length) return null;
  const { date, count } = payload[0].payload;
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 shadow-md">
      <p className="font-bold">
        {count} {unit(count)}
      </p>
      <p className="text-sm text-muted">{formatDate(date)}</p>
    </div>
  );
}

/** One bar per day, with a table alternative. Data: [{ date, count }]. */
export function DailyBarChart({ data, formatDate, unit, caption }) {
  return (
    <div>
      <div className="h-60" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 4, right: 0, bottom: 0, left: 0 }}
            barCategoryGap={2}
            accessibilityLayer={false}
          >
            <CartesianGrid vertical={false} stroke="var(--color-line)" />
            <XAxis
              dataKey="date"
              tickFormatter={formatDate}
              tick={TICK}
              tickLine={false}
              axisLine={{ stroke: 'var(--color-line)' }}
              minTickGap={40}
            />
            <YAxis allowDecimals={false} tick={TICK} tickLine={false} axisLine={false} width={32} />
            <Tooltip
              cursor={{ fill: 'var(--color-mist)' }}
              content={<ChartTooltip formatDate={formatDate} unit={unit} />}
            />
            <Bar
              dataKey="count"
              fill="var(--color-secondary)"
              radius={[4, 4, 0, 0]}
              maxBarSize={18}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-3">
        <summary className="inline-block cursor-pointer py-1 font-medium text-primary hover:underline">
          View as table
        </summary>
        <div className="mt-2 max-h-56 overflow-y-auto">
          <table className="w-full text-left">
            <caption className="sr-only">{caption}</caption>
            <thead className="text-sm text-muted">
              <tr>
                <th className="py-1.5 font-medium">Day</th>
                <th className="py-1.5 text-right font-medium">Count</th>
              </tr>
            </thead>
            <tbody>
              {data.map(({ date, count }) => (
                <tr key={date} className="border-t border-line">
                  <td className="py-1.5">{formatDate(date)}</td>
                  <td className="py-1.5 text-right tabular-nums">{count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
