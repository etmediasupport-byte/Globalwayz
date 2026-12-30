import { PriceBreakdown } from '../../../components/legalization/PriceBreakdown.jsx';
import { QuoteTime } from '../../../components/legalization/QuoteResult.jsx';
import { DetailList } from '../../../components/ui/DetailList.jsx';
import { orderRows } from './orderRows.js';

/** What the quote is for and what it costs. children are shown below. */
export function QuoteSummary({ data, quote, children }) {
  return (
    <aside className="rounded-xl border border-line bg-white p-5 sm:p-7">
      <h2 className="mb-1 text-xl font-bold">Your quote</h2>
      <p className="mb-4 text-muted">{data.reference}</p>
      <DetailList rows={orderRows(data)} />
      <div className="mt-5 space-y-5">
        <QuoteTime quote={quote} />
        {quote.total ? (
          <div>
            <PriceBreakdown quote={quote} />
          </div>
        ) : (
          <p className="font-semibold">We will send you the price for these choices.</p>
        )}
      </div>
      {children}
    </aside>
  );
}
