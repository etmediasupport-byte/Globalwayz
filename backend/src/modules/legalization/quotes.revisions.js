import { AppError } from '../../utils/AppError.js';
import { applyRule } from './legalization.pricing.js';

/**
 * A quote with the amounts set by staff. The totals are worked out like those of a pricing rule.
 * input: { currency, lines: [{ name, amount, isTaxable }], discounts: [{ name, amount }],
 * taxes: [{ name, rate }] }. isRevised keeps the price from being replaced by a calculated one.
 */
export function toRevisedQuote({ currency, lines, discounts, taxes }, old) {
  const price = applyRule(
    {
      mode: 'FIXED',
      currency,
      charges: lines.map((line) => ({ ...line, type: 'SERVICE', per: 'APPLICATION' })),
      discounts: discounts.map(({ name, amount }) => ({
        name,
        kind: 'AMOUNT',
        value: amount,
        appliesTo: 'ALL',
        quantityMin: 1,
      })),
      taxes,
    },
    { documentCount: 1 },
  );
  if (price.problem) {
    throw new AppError(422, 'VALIDATION_ERROR', 'The price must be above zero', [
      { field: 'body.lines', message: 'The price must be above zero' },
    ]);
  }
  const { processingOptions = [], processingOptionId = null } = old ?? {};
  return {
    documentCount: 1,
    ...old,
    ...price,
    isOffered: true,
    mode: 'FIXED',
    isRevised: true,
    processingOptionId,
    processingOptions: processingOptions.map((option) =>
      option.id === processingOptionId ? { ...option, currency, total: price.total } : option,
    ),
  };
}

/** A revised quote is not based on a pricing rule any more. */
export const revisedPrice = (quote, snapshot) => ({
  quote,
  pricingSnapshot: {
    ...snapshot,
    calculatedAt: new Date().toISOString(),
    problem: null,
    rule: null,
    isRevised: true,
  },
  total: quote.total,
  currency: quote.currency,
});
