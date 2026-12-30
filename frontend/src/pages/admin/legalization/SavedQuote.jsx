import { PriceBreakdown } from '../../../components/legalization/PriceBreakdown.jsx';
import { formatDateTime } from '../../../utils/dates.js';
import { chargeText, datesText, discountText, quantityText, scopeText, taxText } from '../../../utils/pricing.js';

/** The rule as it was when the price was saved, which may have changed since. */
function RuleSnapshot({ rule }) {
  const lines = [
    scopeText(rule.appliesTo),
    quantityText(rule),
    `Days: ${datesText(rule)}`,
    ...rule.charges.map(chargeText),
    ...rule.discounts.map(discountText),
    ...rule.taxes.map(taxText),
  ];
  return (
    <details className="mt-3">
      <summary className="cursor-pointer font-semibold">
        Pricing rule used{rule.name && `: ${rule.name}`}
      </summary>
      <ul className="mt-2 space-y-1 text-muted">
        {lines.map((line, index) => (
          <li key={index}>{line}</li>
        ))}
      </ul>
    </details>
  );
}

/** The price saved with an application or a request for a quote. */
export function SavedQuote({ quote, snapshot }) {
  return (
    <div className="rounded-lg bg-mist p-5">
      {quote?.total ? (
        <PriceBreakdown quote={quote} />
      ) : (
        <>
          <p className="text-lg font-bold">Custom quote needed</p>
          <p className="mt-1 text-muted">{snapshot?.problem ?? 'No price was set for these choices'}.</p>
        </>
      )}
      {snapshot && (
        <div className="mt-4 border-t border-line pt-3 text-sm">
          <p className="text-muted">
            {snapshot.isRevised ? 'Set by your team' : 'Worked out'} on{' '}
            {formatDateTime(snapshot.calculatedAt)}
          </p>
          {snapshot.rule && <RuleSnapshot rule={snapshot.rule} />}
        </div>
      )}
    </div>
  );
}
