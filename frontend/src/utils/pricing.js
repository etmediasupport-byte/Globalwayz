import { CHARGE_PER, CHARGE_TYPES, DISCOUNT_BASES, PER_PAGE } from '../constants/pricing.js';
import { formatMoney } from './money.js';

const nameIn = (list, id) => list.find((item) => item.id === id)?.name;

export const formatCount = (count) => `${count} ${count === 1 ? 'document' : 'documents'}`;

const QUANTITIES = {
  DOCUMENT: (count) => (count === 1 ? '' : ` for ${formatCount(count)}`),
  PAGE: (count) => ` for ${count} ${count === 1 ? 'page' : 'pages'}`,
  APPLICATION: () => '',
};
/** One charge of a quote, such as "Service fee for 3 documents". */
export const lineText = ({ name, per, quantity }) => name + QUANTITIES[per](quantity);

export function quantityText({ quantityMin, quantityMax }) {
  if (quantityMax === null) {
    return quantityMin === 1 ? 'Any number of documents' : `${quantityMin} or more documents`;
  }
  return quantityMin === quantityMax
    ? formatCount(quantityMin)
    : `${quantityMin} to ${quantityMax} documents`;
}

const day = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'UTC' });
const formatDay = (value) => day.format(new Date(value));

export function datesText({ startsOn, endsOn }) {
  if (startsOn && endsOn) return `${formatDay(startsOn)} to ${formatDay(endsOn)}`;
  if (startsOn) return `From ${formatDay(startsOn)}`;
  return endsOn ? `Until ${formatDay(endsOn)}` : 'Always';
}

/** The charges of a rule in short, before discounts and taxes. */
export function priceSummary({ mode, currency, charges }) {
  if (mode === 'CUSTOM_QUOTE') return 'Custom quote';
  const total = (per) =>
    charges
      .filter((charge) => charge.per === per && charge.type !== 'TRANSLATION')
      .reduce((sum, { amount }) => sum + Number(amount), 0);
  const parts = [
    [total('DOCUMENT'), 'per document'],
    [total('APPLICATION'), 'per application'],
  ];
  return (
    parts
      .filter(([amount]) => amount > 0)
      .map(([amount, per]) => `${formatMoney(amount, currency)} ${per}`)
      .join(' + ') || 'No price'
  );
}

export const chargeText = ({ type, name, amount, per, isTaxable }) =>
  `${name || nameIn(CHARGE_TYPES, type)}: ${amount}, ${nameIn([...CHARGE_PER, PER_PAGE], per)?.toLowerCase()}${isTaxable ? ', taxed' : ''}`;

export const discountText = ({ name, kind, value, appliesTo, quantityMin }) =>
  `${name}: ${value}${kind === 'PERCENT' ? '%' : ''} off ${nameIn(DISCOUNT_BASES, appliesTo)?.toLowerCase()}${quantityMin > 1 ? `, from ${quantityMin} documents` : ''}`;

export const taxText = ({ name, rate }) => `${name}: ${rate}%`;

/** Where a rule that was saved with a quote applies. */
export function scopeText({ destination, originCountry, state, processingOption }) {
  const origin = [state, originCountry].filter(Boolean).join(', ');
  const parts = [
    destination && `used in ${destination}`,
    origin && `issued in ${origin}`,
    processingOption && `${processingOption} only`,
  ].filter(Boolean);
  const text = parts.join(', ');
  return text ? text[0].toUpperCase() + text.slice(1) : 'Any place and option';
}

/** What an option costs extra, or nothing. */
export const feeText = ({ extraFee, extraFeePer, currency }) =>
  Number(extraFee) > 0
    ? `${formatMoney(extraFee, currency)} ${extraFeePer === 'DOCUMENT' ? 'per document' : 'per application'}`
    : '';

/** The name of an option with its extra charge. */
export const withFee = (option) =>
  feeText(option) ? `${option.name} (+${feeText(option)})` : option.name;

/** The same for an option of a form, which has a label. */
export const optionText = (option) => withFee({ ...option, name: option.label });

/** The translation chosen in an application or a request for a quote. */
export const translationText = ({ translationOption: option, translationPages: pages }) =>
  option &&
  `${option.name}, ${pages} ${pages === 1 ? 'page' : 'pages'}`;
