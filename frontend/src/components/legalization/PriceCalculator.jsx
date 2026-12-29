import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { formatDays } from '../../utils/dates.js';
import { formatMoney } from '../../utils/money.js';
import { CONTROL } from '../forms/controlStyles.js';

const NO_CHOICES = {
  originCountryId: '',
  stateId: '',
  cityId: '',
  countryId: '',
  visaCategoryId: '',
  processingTimeId: '',
  translationOptionId: '',
  translationPages: '1',
};

function Choice({ label, emptyLabel = 'Choose…', options = [], value, onChange }) {
  const id = useId();
  if (options.length === 0) return null;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={CONTROL}
      >
        {emptyLabel && <option value="">{emptyLabel}</option>}
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Lists the parts of a price. Fees of zero are left out, except the two main ones. */
export function PriceBreakdown({ quote }) {
  const rows = [
    ['Service fee', quote.serviceFee],
    ['Government fee', quote.governmentFee],
    ...(Number(quote.speedFee) ? [['Speed', quote.speedFee]] : []),
    ...(Number(quote.translationFee) ? [['Translation', quote.translationFee]] : []),
  ];
  return (
    <>
      <p className="font-display text-4xl font-extrabold">{formatMoney(quote.total)}</p>
      <dl className="mt-3 space-y-1 text-muted">
        {rows.map(([label, amount]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt>{label}</dt>
            <dd>{formatMoney(amount)}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

const withInitial = (initial = {}) => ({
  ...NO_CHOICES,
  ...Object.fromEntries(Object.entries(initial).filter(([, value]) => value)),
});

/**
 * lists: originCountries, states, cities, countries, visaCategories and translationOptions.
 * countries are the destinations. initial: the choices made before the customer changes them.
 */
export function PriceCalculator({ queryKey, fetchQuote, lists, initial }) {
  const pagesId = useId();
  const [choices, setChoices] = useState(() => withInitial(initial));
  const set = (name) => (value) => setChoices((current) => ({ ...current, [name]: value }));
  // With a single issuing country there is nothing to choose, so its states are shown at once.
  const originCountries = lists.originCountries ?? lists.countries;
  const hasOrigins = originCountries.length > 1;
  const {
    data: quote,
    error,
    isPending,
  } = useQuery({
    queryKey: ['legalization', 'quote', queryKey, choices],
    queryFn: ({ signal }) => fetchQuote(choices, { signal }),
    placeholderData: keepPreviousData,
  });

  const speeds = (quote?.processingTimes ?? []).map(({ id, name, daysMin, daysMax }) => ({
    id,
    name: `${name}, ${formatDays(daysMin, daysMax)}`,
  }));
  // The API falls back to another speed when the chosen one is not available for the country.
  const speed = quote?.processingTimeId ?? '';

  return (
    <>
      <div className="space-y-4">
        <Choice
          label="Country that issued it"
          options={hasOrigins ? originCountries : []}
          value={choices.originCountryId}
          onChange={(originCountryId) =>
            setChoices((current) => ({ ...current, originCountryId, stateId: '', cityId: '' }))
          }
        />
        <Choice
          label="State that issued it"
          options={lists.states.filter(
            ({ countryId }) => !hasOrigins || countryId === choices.originCountryId,
          )}
          value={choices.stateId}
          onChange={(stateId) =>
            setChoices((current) => ({ ...current, stateId, cityId: '' }))
          }
        />
        <Choice
          label="City that issued it"
          options={lists.cities.filter(({ stateId }) => stateId === choices.stateId)}
          value={choices.cityId}
          onChange={set('cityId')}
        />
        <Choice
          label="Country where you will use it"
          options={lists.countries}
          value={choices.countryId}
          onChange={set('countryId')}
        />
        <Choice
          label="Reason for travel"
          options={lists.visaCategories}
          value={choices.visaCategoryId}
          onChange={set('visaCategoryId')}
        />
        <Choice
          label="Speed"
          emptyLabel={null}
          options={speeds}
          value={speed}
          onChange={set('processingTimeId')}
        />
        <Choice
          label="Translation"
          emptyLabel="No translation"
          options={lists.translationOptions}
          value={choices.translationOptionId}
          onChange={set('translationOptionId')}
        />
        {choices.translationOptionId && (
          <div>
            <label htmlFor={pagesId} className="mb-1.5 block font-semibold">
              Pages to translate
            </label>
            <input
              id={pagesId}
              type="number"
              min="1"
              max="1000"
              value={choices.translationPages}
              onChange={(event) => set('translationPages')(event.target.value)}
              className={CONTROL}
            />
          </div>
        )}
      </div>
      <div aria-live="polite" className="mt-6 min-h-32 border-t border-line pt-5">
        {isPending && <p className="text-muted">Checking…</p>}
        {error && <p className="text-red-700">The price could not be loaded. {error.message}</p>}
        {quote && !error && !quote.isOffered && (
          <p className="font-semibold">This service is not available for these choices.</p>
        )}
        {quote?.isOffered && !error && quote.total === null && (
          <p className="font-semibold">Price on request for these choices.</p>
        )}
        {quote?.isOffered && !error && quote.total !== null && <PriceBreakdown quote={quote} />}
      </div>
    </>
  );
}
