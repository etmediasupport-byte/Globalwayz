import { formatMoney } from '../../utils/money.js';
import { lineText } from '../../utils/pricing.js';

/** A price worked out by the server, with everything it is made of. */
export function PriceBreakdown({ quote }) {
  const { currency, lines, discounts, taxes, subtotal, total } = quote;
  const money = (amount) => formatMoney(amount, currency);
  const rows = [
    ...lines
      .filter(({ amount }) => Number(amount))
      .map((line) => [lineText(line), money(line.amount)]),
    ...(discounts.length + taxes.length > 0 ? [['Subtotal', money(subtotal), true]] : []),
    ...discounts.map(({ name, amount }) => [name, `−${money(amount)}`]),
    ...taxes.map(({ name, rate, amount }) => [`${name} (${rate}%)`, money(amount)]),
  ];
  return (
    <>
      <p className="font-display text-4xl font-extrabold">{money(total)}</p>
      <dl className="mt-3 space-y-1 text-muted">
        {rows.map(([label, amount, isSum], index) => (
          <div
            key={index}
            className={`flex justify-between gap-4 ${isSum ? 'mt-2 border-t border-line pt-2' : ''}`}
          >
            <dt className="min-w-0 break-words">{label}</dt>
            <dd className="whitespace-nowrap tabular-nums">{amount}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
