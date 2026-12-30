import { useId } from 'react';
import { MAX_DOCUMENTS } from '../../constants/pricing.js';
import { formatDays } from '../../utils/dates.js';
import { formatMoney } from '../../utils/money.js';
import { CONTROL } from '../forms/controlStyles.js';

function Choice({ label, emptyLabel = 'Choose…', options = [], value, onChange, hint }) {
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
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={CONTROL}
      >
        {emptyLabel && <option value="">{emptyLabel}</option>}
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

function Amount({ label, value, onChange, max }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min="1"
        max={max}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={CONTROL}
      />
    </div>
  );
}

const speedName = ({ name, daysMin, daysMax, total, currency }) =>
  [name, formatDays(daysMin, daysMax), total && formatMoney(total, currency)]
    .filter(Boolean)
    .join(', ');

/**
 * Everything that affects a price.
 * lists: originCountries, states, cities, countries, visaCategories and translationOptions.
 * countries are the destinations. quote: the current price, for the speeds that can be chosen.
 */
export function PriceChoices({ lists, choices, setChoices, quote }) {
  const set = (name) => (value) => setChoices((current) => ({ ...current, [name]: value }));
  // With a single issuing country there is nothing to choose, so its states are shown at once.
  const originCountries = lists.originCountries ?? lists.countries;
  const hasOrigins = originCountries.length > 1;
  const speeds = quote?.processingOptions ?? [];
  // The API falls back to another speed when the chosen one is not available for the place.
  const speed = speeds.find(({ id }) => id === quote.processingOptionId);

  return (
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
        onChange={(stateId) => setChoices((current) => ({ ...current, stateId, cityId: '' }))}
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
      <Amount
        label="Number of documents"
        value={choices.documentCount}
        max={MAX_DOCUMENTS}
        onChange={set('documentCount')}
      />
      <Choice
        label="Speed"
        emptyLabel={null}
        options={speeds.map((item) => ({ id: item.id, name: speedName(item) }))}
        value={speed?.id ?? ''}
        onChange={set('processingOptionId')}
        hint={speed?.description}
      />
      <Choice
        label="Translation"
        emptyLabel="No translation"
        options={lists.translationOptions}
        value={choices.translationOptionId}
        onChange={set('translationOptionId')}
      />
      {choices.translationOptionId && (
        <Amount
          label="Pages to translate"
          value={choices.translationPages}
          max={1000}
          onChange={set('translationPages')}
        />
      )}
    </div>
  );
}
