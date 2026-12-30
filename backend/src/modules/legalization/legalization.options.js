import { AppError } from '../../utils/AppError.js';
import * as repository from './legalization.repository.js';

/*
 * Options are what customers choose from in dropdowns: visa categories, processing options,
 * translations, and the options of every list. They can be limited to services, destinations and
 * issuing states, and an option of a list can also depend on what was chosen in another field.
 * frontend/src/utils/options.js has the same rules, so that forms can follow along.
 */

const allows = (list = [], id) => list.length === 0 || list.some((item) => item.id === id);

/** An option with limits is offered only once a matching service or place was chosen. */
export const isOptionOffered = (option, { serviceId, countryId, stateId }) =>
  allows(option.services, serviceId) &&
  allows(option.countries, countryId) &&
  allows(option.states, stateId);

/**
 * The options each SELECT field offers after what was chosen in the others, as a Map by field id.
 * fields: with options: [{ id, dependsOn: [ids] }]. answers: values by field id.
 * kept: options that count as chosen in any case.
 */
export function optionsByField(fields, answers, kept = []) {
  const selects = fields.filter(({ type }) => type === 'SELECT');
  const always = new Set(kept);
  let chosen = new Set([...always, ...selects.map(({ id }) => answers[id]).filter(Boolean)]);

  // A choice that is itself not offered cannot unlock anything, so this repeats until it settles.
  for (;;) {
    const offered = new Map(
      selects.map(({ id, options }) => [
        id,
        options.filter(
          ({ dependsOn = [] }) =>
            dependsOn.length === 0 || dependsOn.some((key) => chosen.has(key)),
        ),
      ]),
    );
    const next = new Set([
      ...always,
      ...selects
        .filter(({ id }) => offered.get(id).some((option) => option.id === answers[id]))
        .map(({ id }) => answers[id]),
    ]);
    if (next.size === chosen.size) return offered;
    chosen = next;
  }
}

export const hasFee = ({ extraFee }) => Number(extraFee) > 0;

/** The options of a field for some choices. Without choices, all of them with their limits. */
export function toFieldOptions(optionList, choices) {
  if (!optionList?.isActive) return [];
  const idsOf = (items) => items.map(({ id }) => id);
  return optionList.options
    .filter((option) => !choices || isOptionOffered(option, choices))
    .map(({ services, countries, states, dependsOn, ...option }) => ({
      ...option,
      dependsOn: idsOf(dependsOn),
      ...(!choices && {
        serviceIds: idsOf(services),
        countryIds: idsOf(countries),
        stateIds: idsOf(states),
      }),
    }));
}

const problem = (field, message) =>
  new AppError(422, 'VALIDATION_ERROR', 'Validation failed', [{ field: `body.${field}`, message }]);

/** Options may not wait for each other, because then nobody could ever choose them. */
export async function checkDependencies({ optionListId, dependsOnIds }, id) {
  if (dependsOnIds.length === 0 && !id) return;
  const byId = new Map(
    (await repository.findOptionLinks()).map((option) => [
      option.id,
      { ...option, dependsOn: option.dependsOn.map((item) => item.id) },
    ]),
  );
  const others = [
    ...dependsOnIds.map((key) => byId.get(key)),
    ...(id ? [...byId.values()].filter(({ dependsOn }) => dependsOn.includes(id)) : []),
  ];
  if (others.some((option) => option?.optionListId === optionListId)) {
    throw problem('dependsOnIds', 'Choose options of another group');
  }
  const seen = new Set();
  const waiting = [...dependsOnIds];
  while (waiting.length > 0) {
    const next = waiting.pop();
    if (next === id) throw problem('dependsOnIds', 'These options would wait for each other');
    if (seen.has(next)) continue;
    seen.add(next);
    waiting.push(...(byId.get(next)?.dependsOn ?? []));
  }
}
