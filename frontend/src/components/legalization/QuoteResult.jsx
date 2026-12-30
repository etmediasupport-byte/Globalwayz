import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { PATHS } from '../../constants/paths.js';
import { formatDate, formatDays } from '../../utils/dates.js';
import { Button } from '../ui/Button.jsx';
import { PriceBreakdown } from './PriceBreakdown.jsx';

/** The time the chosen speed takes. */
export function QuoteTime({ quote }) {
  const speed = quote.processingOptions.find(({ id }) => id === quote.processingOptionId);
  if (!speed) return null;
  return (
    <div className="rounded-lg bg-mist p-4">
      <p className="text-sm text-muted">Estimated processing time</p>
      <p className="text-lg font-bold">
        {formatDays(speed.daysMin, speed.daysMax)}{' '}
        <span className="font-normal text-muted">({speed.name})</span>
      </p>
    </div>
  );
}

/**
 * result: what the API returned for the quote. Without a reference it is a preview, which is never
 * saved.
 */
export function QuoteResult({ result: { quote, reference, token, expiresAt }, email, onChange }) {
  const title = useRef(null);
  useEffect(() => title.current.focus(), []);

  return (
    <div className="space-y-5">
      <div>
        <h3 ref={title} tabIndex={-1} className="text-lg font-bold">
          {quote.total ? 'Your quote' : 'We will send you a price'}
        </h3>
        {reference ? (
          <p className="mt-1 text-muted">
            Reference <strong className="whitespace-nowrap text-primary">{reference}</strong>
          </p>
        ) : (
          <p className="mt-1 text-muted">This is a preview, so nothing was saved.</p>
        )}
      </div>
      {quote.total ? (
        <div>
          <PriceBreakdown quote={quote} />
        </div>
      ) : (
        <p>
          The price for these choices is worked out individually. We will contact you
          {email && (
            <>
              {' '}
              at <span className="font-semibold break-words">{email}</span>
            </>
          )}
          . You can already continue with your application.
        </p>
      )}
      <QuoteTime quote={quote} />
      <div className="space-y-3">
        {token && (
          // The part after # is never sent to a server, so the link stays out of its logs.
          <Link
            to={`${PATHS.APPLY}#${token}`}
            className="flex min-h-12 items-center justify-center rounded-lg bg-primary px-5 font-semibold text-white transition-colors hover:bg-secondary"
          >
            Continue Application
          </Link>
        )}
        <Button variant="outline" className="w-full" onClick={onChange}>
          Change details
        </Button>
      </div>
      {expiresAt && (
        <p className="text-sm text-muted">You can continue until {formatDate(expiresAt)}.</p>
      )}
    </div>
  );
}
