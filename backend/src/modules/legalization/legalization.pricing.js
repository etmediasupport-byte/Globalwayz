import { toDay, today } from '../../utils/days.js';
import { divide, fromHundredths, percentOf, toHundredths } from '../../utils/money.js';
import { isOptionOffered } from './legalization.options.js';
import {
  byCloseness,
  closeness,
  completeOrigin,
  isForPlace,
  isOffered,
  placeKey,
  validMappings,
} from './legalization.places.js';
import * as repository from './legalization.repository.js';

/*
 * The only place where prices are worked out. What a browser sends is never used as an amount.
 *
 * 1. Pricing rules are found for the service and place, and those for another speed, number of
 *    documents or day are left out.
 * 2. The most specific rule is used: destination, then issuing state, then issuing country, then
 *    processing option. findConflict stops two rules of the same kind from applying at once.
 * 3. Charges, minus discounts, plus taxes make the total. Without a usable price there is no total,
 *    and the customer is asked to request a quote.
 */

export const CHARGE_TYPES = {
  SERVICE: 'Service fee',
  GOVERNMENT: 'Government or authority fee',
  VERIFICATION: 'Verification fee',
  TRANSLATION: 'Translation fee',
  COURIER: 'Courier or delivery fee',
  PROCESSING: 'Processing fee',
  ADDITIONAL: 'Additional charge',
};

// --- Processing options ---

/**
 * What a service offers at a place. times: the changes made for the service and matching places,
 * which count more than the limits of the option itself.
 */
export function availableOptions(options, times, choices = {}) {
  const closest = new Map();
  for (const time of byCloseness(times)) {
    if (!closest.has(time.processingOptionId)) closest.set(time.processingOptionId, time);
  }
  return options
    .filter(
      (option) =>
        closest.get(option.id)?.isAvailable ??
        (option.isForAllServices && isOptionOffered(option, choices)),
    )
    .map((option) => {
      const time = closest.get(option.id);
      return {
        id: option.id,
        name: option.name,
        description: option.description,
        daysMin: time?.daysMin ?? option.daysMin,
        daysMax: time?.daysMax ?? option.daysMax,
        extraFee: fromHundredths(toHundredths(time?.extraFee ?? option.extraFee)),
        extraFeePer: option.extraFeePer,
        currency: option.currency,
      };
    });
}

// --- Choosing the rule ---

/** The place counts first, and a processing option decides between rules for the same place. */
const priority = (rule) => closeness(rule) * 2 + (rule.processingOptionId ? 1 : 0);

const isLive = ({ isActive, isPublished }) => isActive && isPublished;

/**
 * Most specific first. Live rules of the same kind never overlap, but a draft may overlap the rule it
 * is going to replace, so drafts come first. The rest only keeps the order the same every time.
 */
const byPriority = (rules) =>
  rules.toSorted(
    (a, b) =>
      priority(b) - priority(a) ||
      Number(isLive(a)) - Number(isLive(b)) ||
      new Date(b.createdAt) - new Date(a.createdAt) ||
      (a.id < b.id ? -1 : 1),
  );

const quantityText = ({ quantityMin, quantityMax }) => {
  if (quantityMax === null) return `${quantityMin} or more documents`;
  if (quantityMin === quantityMax) {
    return quantityMin === 1 ? '1 document' : `${quantityMin} documents`;
  }
  return `${quantityMin} to ${quantityMax} documents`;
};

/** Why a rule for this place is not used, or null when it can be. */
function whyNotUsed(rule, { processingOptionId, documentCount, day }) {
  const { quantityMin, quantityMax } = rule;
  const [startsOn, endsOn] = [toDay(rule.startsOn), toDay(rule.endsOn)];
  if (!rule.isActive) return 'It is inactive';
  if (rule.processingOptionId && rule.processingOptionId !== processingOptionId) {
    return `Only for ${rule.processingOption.name}`;
  }
  if (documentCount < quantityMin || documentCount > (quantityMax ?? Infinity)) {
    return `Only for ${quantityText(rule)}`;
  }
  if (startsOn && day < startsOn) return `Starts on ${startsOn}`;
  if (endsOn && day > endsOn) return `Ended on ${endsOn}`;
  return null;
}

export const pickRule = (rules, choices) =>
  byPriority(rules).find((rule) => whyNotUsed(rule, choices) === null) ?? null;

const SAME_KIND = ['serviceId', 'countryId', 'originCountryId', 'stateId', 'processingOptionId'];

/** No limit counts as the smallest or largest value. */
const overlaps = (minA, maxA, minB, maxB) =>
  (minA === null || maxB === null || minA <= maxB) &&
  (minB === null || maxA === null || minB <= maxA);

/**
 * Finds a pair of live rules that would both apply to the same choices, or null. Only pairs with one
 * of the changed rules count.
 */
export function findConflict(rules, changedIds) {
  const changed = new Set(changedIds);
  const live = rules.filter(isLive);
  for (const rule of live.filter(({ id }) => changed.has(id))) {
    const other = live.find(
      (item) =>
        item.id !== rule.id &&
        SAME_KIND.every((key) => (item[key] ?? null) === (rule[key] ?? null)) &&
        overlaps(rule.quantityMin, rule.quantityMax, item.quantityMin, item.quantityMax) &&
        overlaps(
          toDay(rule.startsOn),
          toDay(rule.endsOn),
          toDay(item.startsOn),
          toDay(item.endsOn),
        ),
    );
    if (other) return { rule, other };
  }
  return null;
}

function datesText({ startsOn, endsOn }) {
  if (!startsOn && !endsOn) return 'on any day';
  if (!endsOn) return `from ${toDay(startsOn)}`;
  if (!startsOn) return `until ${toDay(endsOn)}`;
  return `from ${toDay(startsOn)} to ${toDay(endsOn)}`;
}

export const describeConflict = ({ other }) =>
  `Another published rule${other.name ? `, “${other.name}”,` : ''} already sets this price for ` +
  `${quantityText(other)} ${datesText(other)}. Change the number of documents or the dates, or ` +
  'unpublish that rule first.';

// --- Calculating ---

const sum = (values) => values.reduce((total, value) => total + value, 0n);

/**
 * The charges of the rule, those of the speed and translation unless the rule has its own, and those
 * of other options that cost extra.
 */
function chargesFor(rule, { option, translation, extras = [] }) {
  const has = (wanted) => rule.charges.some(({ type }) => type === wanted);
  const charges = rule.charges
    .filter(({ type }) => type !== 'TRANSLATION' || translation)
    .map((charge) => ({ ...charge, currency: rule.currency }));
  if (option && !has('PROCESSING')) {
    charges.push({
      type: 'PROCESSING',
      name: option.name,
      amount: option.extraFee,
      per: option.extraFeePer,
      currency: option.currency,
      isTaxable: true,
    });
  }
  if (translation && !has('TRANSLATION')) {
    charges.push({
      type: 'TRANSLATION',
      amount: translation.pricePerPage,
      per: 'PAGE',
      currency: translation.currency,
      isTaxable: true,
    });
  }
  for (const { name, extraFee, extraFeePer, currency } of extras) {
    charges.push({
      type: 'ADDITIONAL',
      name,
      amount: extraFee,
      per: extraFeePer,
      currency,
      isTaxable: true,
    });
  }
  return charges;
}

/** Takes a discount off the lines, in proportion to what is left of each, and returns its amount. */
function applyDiscount({ kind, value, appliesTo }, lines) {
  const chosen = lines.filter(({ type }) => appliesTo === 'ALL' || type === 'SERVICE');
  const left = sum(chosen.map((line) => line.left));
  const wanted =
    kind === 'PERCENT'
      ? percentOf(sum(chosen.map((line) => line.amount)), toHundredths(value))
      : toHundredths(value);
  const discount = wanted < left ? wanted : left;
  if (discount === 0n) return 0n;

  // Shares are cut from a running total, so together they are exactly the discount.
  let before = 0n;
  let taken = 0n;
  for (const line of chosen) {
    before += line.left;
    const share = divide(discount * before, left) - taken;
    line.left -= share;
    taken += share;
  }
  return discount;
}

/**
 * The full price of one rule, or { problem } when it has none.
 * choices: { option, translation, extras, documentCount, translationPages }
 */
export function applyRule(rule, choices) {
  if (rule.mode === 'CUSTOM_QUOTE') return { problem: 'This rule asks for a custom quote' };
  // The extra charge of a speed or translation alone is not the price of the service.
  if (
    !rule.charges.some(({ type, amount }) => type !== 'TRANSLATION' && toHundredths(amount) > 0n)
  ) {
    return { problem: 'This rule has no charges above zero' };
  }

  const { documentCount } = choices;
  const quantities = {
    APPLICATION: 1,
    DOCUMENT: documentCount,
    PAGE: Math.max(1, choices.translationPages ?? 0),
  };
  const lines = [];
  for (const { type, name, amount, per, isTaxable, currency } of chargesFor(rule, choices)) {
    const unit = toHundredths(amount);
    if (unit === 0n) continue;
    if (currency !== rule.currency) {
      return {
        problem: `The ${CHARGE_TYPES[type].toLowerCase()} is in ${currency} and this rule is in ${rule.currency}. Add this charge to the rule`,
      };
    }
    const total = unit * BigInt(quantities[per]);
    lines.push({
      type,
      name: name || CHARGE_TYPES[type],
      per,
      quantity: quantities[per],
      unit,
      amount: total,
      left: total,
      isTaxable: Boolean(isTaxable),
    });
  }

  const discounts = rule.discounts
    .filter(({ quantityMin }) => documentCount >= quantityMin)
    .map((discount) => ({ name: discount.name, amount: applyDiscount(discount, lines) }))
    .filter(({ amount }) => amount > 0n);
  const net = sum(lines.map(({ left }) => left));
  if (net === 0n) return { problem: 'The price is zero' };

  const taxable = sum(lines.filter((line) => line.isTaxable).map(({ left }) => left));
  const taxes = rule.taxes
    .map(({ name, rate }) => ({ name, rate, amount: percentOf(taxable, toHundredths(rate)) }))
    .filter(({ amount }) => amount > 0n);

  const withText = (item) => ({ ...item, amount: fromHundredths(item.amount) });
  return {
    currency: rule.currency,
    lines: lines.map(({ type, name, per, quantity, unit, amount, isTaxable }) => ({
      type,
      name,
      per,
      quantity,
      unitAmount: fromHundredths(unit),
      amount: fromHundredths(amount),
      isTaxable,
    })),
    subtotal: fromHundredths(sum(lines.map(({ amount }) => amount))),
    discounts: discounts.map(withText),
    taxes: taxes.map(withText),
    total: fromHundredths(net + sum(taxes.map(({ amount }) => amount))),
  };
}

// --- Quotes ---

/** The parts of a rule kept with a quote, so that it can be explained after the rule has changed. */
const toSnapshot = (rule) =>
  rule && {
    id: rule.id,
    name: rule.name,
    appliesTo: {
      service: rule.service?.name,
      destination: rule.country?.name ?? null,
      originCountry: rule.originCountry?.name ?? null,
      state: rule.state?.name ?? null,
      processingOption: rule.processingOption?.name ?? null,
    },
    mode: rule.mode,
    currency: rule.currency,
    quantityMin: rule.quantityMin,
    quantityMax: rule.quantityMax,
    startsOn: toDay(rule.startsOn),
    endsOn: toDay(rule.endsOn),
    charges: rule.charges,
    discounts: rule.discounts,
    taxes: rule.taxes,
    updatedAt: rule.updatedAt,
  };

/** Every rule for the place in order of priority, with the reason when it is not used. */
const explain = (rules, used, choices) =>
  byPriority(rules).map((rule) => ({
    ...toSnapshot(rule),
    isDraft: !rule.isPublished,
    isUsed: rule === used,
    reason: rule === used ? null : (whyNotUsed(rule, choices) ?? 'A more specific rule is used'),
  }));

/** Without a choice, the cheapest speed is used. */
function cheapest(speeds) {
  const priced = speeds.filter(({ price }) => price.total);
  // Amounts in different currencies cannot be compared, so the first speed counts.
  if (new Set(priced.map(({ price }) => price.currency)).size > 1) return priced[0];
  const [first] = priced.toSorted((a, b) => {
    const difference = toHundredths(a.price.total) - toHundredths(b.price.total);
    if (difference !== 0n) return difference < 0n ? -1 : 1;
    return (a.option?.daysMax ?? 0) - (b.option?.daysMax ?? 0);
  });
  return first ?? speeds[0];
}

/** The price with one speed. rules: those for the service and place. */
function priceOption(rules, option, { day, ...choices }) {
  const { documentCount } = choices;
  const criteria = { processingOptionId: option?.id ?? null, documentCount, day };
  const rule = pickRule(rules, criteria);
  const price = rule
    ? applyRule(rule, { option, ...choices })
    : { problem: 'No pricing rule applies' };
  return { option, criteria, rule, price };
}

/**
 * Works out the price for a service and the customer's choices. optionIds in the input are the
 * options chosen from lists.
 *
 * quote:    for customers. total is null when the service is not offered or needs a custom quote.
 * snapshot: what the quote was based on, to be saved with it
 * rules:    every rule that was considered, for the simulator
 *
 * withDrafts: also uses rules that are not published. day: the day to price for, today by default.
 */
export async function priceService(serviceId, input, { withDrafts = false, day = today() } = {}) {
  const choices = await completeOrigin(input);
  const documentCount = choices.documentCount ?? 1;
  const [service, rules, options, times, translation, extras] = await Promise.all([
    repository.findOffer(serviceId, choices),
    repository.findMatchingPrices(serviceId, choices, { withDrafts }),
    repository.findActiveProcessingOptions(),
    repository.findMatchingProcessingTimes(serviceId, choices),
    choices.translationOptionId
      ? repository.findActiveTranslationOption(choices.translationOptionId)
      : null,
    repository.findChosenExtras(choices),
  ]);

  const { translationPages } = choices;
  const priceWith = (option) =>
    priceOption(rules, option, { day, documentCount, translation, extras, translationPages });
  const speeds = availableOptions(options, times, {
    ...choices,
    serviceId,
  }).map(priceWith);
  const chosen =
    speeds.find(({ option }) => option.id === choices.processingOptionId) ??
    cheapest(speeds) ??
    priceWith(null);
  const { option, criteria, rule, price } = chosen;

  const offered = Boolean(service) && isOffered(service, choices);
  const hasPrice = offered && !price.problem;
  const quote = {
    isOffered: offered,
    mode: hasPrice ? 'FIXED' : 'CUSTOM_QUOTE',
    documentCount,
    processingOptionId: option?.id ?? null,
    processingOptions: speeds.map((speed) => ({
      id: speed.option.id,
      name: speed.option.name,
      description: speed.option.description,
      daysMin: speed.option.daysMin,
      daysMax: speed.option.daysMax,
      currency: speed.price.currency ?? null,
      total: (offered && speed.price.total) || null,
    })),
    ...(hasPrice ? price : { total: null }),
  };
  return {
    quote,
    snapshot: {
      day,
      calculatedAt: new Date().toISOString(),
      problem: offered ? (price.problem ?? null) : 'The service is not offered for these choices',
      rule: toSnapshot(rule),
      processingOption: option,
      translationOption: translation && {
        id: translation.id,
        name: translation.name,
        pricePerPage: fromHundredths(toHundredths(translation.pricePerPage)),
        currency: translation.currency,
      },
      extras,
      translationPages: translation ? (choices.translationPages ?? 0) : 0,
    },
    rules: explain(rules, rule, criteria),
  };
}

export const calculateQuote = async (serviceId, choices) =>
  (await priceService(serviceId, choices)).quote;

/** The destination alone, and with every issuing place that has its own combination. */
function placesOf(mappings) {
  const places = mappings.flatMap(({ countryId, originCountryId, stateId }) => [
    { countryId },
    { countryId, originCountryId, stateId },
  ]);
  return [...new Map(places.map((place) => [placeKey(place), place])).values()];
}

/**
 * The countries that services are offered for, with the lowest price of one document there and the
 * time it takes at that price. offers: services with all their combinations.
 */
export async function getDestinations(offers) {
  const offered = offers
    .filter(({ hasMappings }) => hasMappings)
    .map((offer) => ({ serviceId: offer.id, mappings: validMappings(offer) }));
  if (offered.every(({ mappings }) => mappings.length === 0)) return [];
  const { rules, times, options } = await repository.findPricing(
    offered.map(({ serviceId }) => serviceId),
  );
  const day = today();

  const found = new Map();
  for (const { serviceId, mappings } of offered) {
    for (const { country } of mappings) {
      if (!found.has(country.id)) found.set(country.id, { country, speeds: [] });
    }
    const isOfService = (row) => row.serviceId === serviceId;
    const [ownRules, ownTimes] = [rules.filter(isOfService), times.filter(isOfService)];
    for (const place of placesOf(mappings)) {
      const isHere = (row) => isForPlace(row, place);
      const rulesHere = ownRules.filter(isHere);
      const speeds = availableOptions(options, ownTimes.filter(isHere), { ...place, serviceId });
      for (const option of speeds.length > 0 ? speeds : [null]) {
        found
          .get(place.countryId)
          .speeds.push(priceOption(rulesHere, option, { day, documentCount: 1 }));
      }
    }
  }

  return [...found.values()]
    .toSorted(
      (a, b) =>
        a.country.sortOrder - b.country.sortOrder || a.country.name.localeCompare(b.country.name),
    )
    .map(({ country: { id, name, slug, isoCode, flag, image }, speeds }) => {
      const { option, price } = cheapest(speeds);
      return {
        ...{ id, name, slug, isoCode, flag, image },
        price: price.total ? { total: price.total, currency: price.currency } : null,
        time: option && { daysMin: option.daysMin, daysMax: option.daysMax },
      };
    });
}

/** What customers get now, and what they would get if the draft rules were published. */
export async function simulatePrice({ serviceId, day, ...choices }) {
  const [live, withDrafts] = await Promise.all([
    priceService(serviceId, choices, { day }),
    priceService(serviceId, choices, { day, withDrafts: true }),
  ]);
  const toResult = ({ quote, snapshot, rules }) => ({ quote, problem: snapshot.problem, rules });
  return { live: toResult(live), withDrafts: toResult(withDrafts) };
}
