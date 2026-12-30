import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { PriceBreakdown } from './PriceBreakdown.jsx';
import { PriceChoices } from './PriceChoices.jsx';
import { startingChoices } from './priceDefaults.js';
import { QuoteRequest } from './QuoteRequest.jsx';

/**
 * Shows the price for the customer's choices, or asks them to request a quote when there is none.
 * lists: see PriceChoices. initial: the choices made before the customer changes them.
 * slug and isPreview: see QuoteRequest.
 */
export function PriceCalculator({ slug, isPreview, fetchQuote, lists, initial }) {
  const [choices, setChoices] = useState(() => startingChoices(initial));
  const {
    data: quote,
    error,
    isPending,
    isPlaceholderData,
  } = useQuery({
    queryKey: ['legalization', 'quote', slug, isPreview, choices],
    queryFn: ({ signal }) => fetchQuote(choices, { signal }),
    placeholderData: keepPreviousData,
  });
  const hasPrice = Boolean(quote?.total);

  return (
    <>
      <PriceChoices {...{ lists, choices, setChoices, quote }} />
      <div aria-live="polite" className="mt-6 border-t border-line pt-5">
        {isPending && <p className="text-muted">Checking…</p>}
        {error && (
          <p className="text-red-700">
            {error.details?.[0]?.message ?? `The price could not be loaded. ${error.message}`}
          </p>
        )}
        {quote && !error && !quote.isOffered && (
          <p className="font-semibold">This service is not available for these choices.</p>
        )}
        {hasPrice && !error && <PriceBreakdown quote={quote} />}
      </div>
      {quote?.isOffered && !error && (
        <QuoteRequest
          slug={slug}
          isPreview={isPreview}
          isDisabled={isPlaceholderData}
          hasPrice={hasPrice}
          // The speed that was priced, also when the customer did not choose one.
          choices={{ ...choices, processingOptionId: quote.processingOptionId }}
        />
      )}
    </>
  );
}
