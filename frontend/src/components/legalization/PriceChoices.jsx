import { MAX_DOCUMENTS } from '../../constants/pricing.js';
import { formatDays } from '../../utils/dates.js';
import { formatMoney } from '../../utils/money.js';
import { withFee } from '../../utils/pricing.js';
import { Field } from '../forms/Field.jsx';

/** A list to choose from, unless there is nothing in it. Describes the option that is chosen. */
const Choice = ({ options = [], ...props }) =>
  options.length === 0 ? null : (
    <Field
      kind="select"
      options={options}
      hint={options.find(({ id }) => id === props.value)?.description}
      {...props}
    />
  );

const Amount = (props) => (
  <Field type="number" inputMode="numeric" min="1" {...props} />
);

const speedName = ({ name, daysMin, daysMax, total, currency }, showsPrice) =>
  [
    name,
    formatDays(daysMin, daysMax),
    showsPrice && total && formatMoney(total, currency),
  ]
    .filter(Boolean)
    .join(', ');

/**
 * Everything that affects a price.
 * lists: originCountries, states, cities, countries, visaCategories and translationOptions.
 * countries are the destinations. quote: the current price, for the speeds that can be chosen.
 * errors: messages by the name of the choice. showsSpeedPrices: adds the price to every speed.
 * labels: other labels by the name of the choice. hidden: names of choices to leave out.
 */
export function PriceChoices({
  lists,
  choices,
  setChoices,
  quote,
  errors = {},
  showsSpeedPrices = true,
  labels = {},
  hidden = [],
}) {
  const set = (name) => (value) => setChoices((current) => ({ ...current, [name]: value }));
  const field = (name, label) => ({
    label: labels[name] || label,
    value: choices[name],
    onChange: set(name),
    error: errors[name],
  });
  const unlessHidden = (name, options) => (hidden.includes(name) ? [] : options);
  // With a single issuing country there is nothing to choose, so its states are shown at once.
  const originCountries = lists.originCountries ?? lists.countries;
  const hasOrigins = originCountries.length > 1;
  const speeds = quote?.processingOptions ?? [];
  // The API falls back to another speed when the chosen one is not available for the place.
  const speed =
    speeds.find(({ id }) => id === choices.processingOptionId) ??
    speeds.find(({ id }) => id === quote.processingOptionId);

  return (
    <div className="space-y-4">
      <Choice
        options={lists.countries}
        {...field('countryId', 'Country where you will use it')}
      />
      <Choice
        options={hasOrigins ? originCountries : []}
        {...field('originCountryId', 'Country that issued it')}
        onChange={(originCountryId) =>
          setChoices((current) => ({ ...current, originCountryId, stateId: '', cityId: '' }))
        }
      />
      <Choice
        options={lists.states.filter(
          ({ countryId }) => !hasOrigins || countryId === choices.originCountryId,
        )}
        {...field('stateId', 'State that issued it')}
        onChange={(stateId) => setChoices((current) => ({ ...current, stateId, cityId: '' }))}
      />
      <Choice
        options={unlessHidden(
          'cityId',
          lists.cities.filter(({ stateId }) => stateId === choices.stateId),
        )}
        optional
        {...field('cityId', 'City that issued it')}
      />
      <Choice
        options={unlessHidden(
          'visaCategoryId',
          lists.visaCategories?.map((item) => ({ ...item, name: withFee(item) })),
        )}
        optional
        {...field('visaCategoryId', 'Reason for travel')}
      />
      <Amount max={MAX_DOCUMENTS} {...field('documentCount', 'Number of documents')} />
      <Choice
        emptyLabel={null}
        options={speeds.map((item) => ({ id: item.id, name: speedName(item, showsSpeedPrices) }))}
        hint={speed?.description}
        {...field('processingOptionId', 'Speed')}
        value={speed?.id ?? ''}
      />
      <Choice
        emptyLabel="No translation"
        options={unlessHidden('translationOptionId', lists.translationOptions)}
        {...field('translationOptionId', 'Translation')}
      />
      {choices.translationOptionId && !hidden.includes('translationOptionId') && (
        <Amount max={1000} {...field('translationPages', 'Pages to translate')} />
      )}
    </div>
  );
}
