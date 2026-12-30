/*
 * Which options a dropdown offers. The same rules as in the backend's legalization.options.js, which
 * checks every choice again, so that forms can follow along while they are filled in.
 */

const allows = (ids = [], id) => ids.length === 0 || ids.includes(id);

/** An option limited to services, destinations or issuing states needs a matching choice. */
export const isOptionOffered = ({ serviceIds, countryIds, stateIds }, values) =>
  allows(serviceIds, values.serviceId) &&
  allows(countryIds, values.countryId) &&
  allows(stateIds, values.stateId);

/**
 * The options that each dropdown offers after what was chosen in the others, as a Map by field id.
 * values: the service and places, and the answers by field id. fixed: options chosen elsewhere.
 */
export function optionsByField(fields, { answers = {}, ...values }, fixed = []) {
  const selects = fields.filter(({ type }) => type === 'SELECT');
  let chosen = new Set([...fixed, ...selects.map(({ id }) => answers[id]).filter(Boolean)]);

  // A choice that is itself not offered cannot unlock anything, so this repeats until it settles.
  for (;;) {
    const isOffered = (option) =>
      option.isSaved ||
      (isOptionOffered(option, values) &&
        (!option.dependsOn?.length || option.dependsOn.some((id) => chosen.has(id))));
    const offered = new Map(selects.map(({ id, options }) => [id, options.filter(isOffered)]));
    const next = new Set([
      ...fixed,
      ...selects
        .filter(({ id }) => offered.get(id).some((option) => option.id === answers[id]))
        .map(({ id }) => answers[id]),
    ]);
    if (next.size === chosen.size) return offered;
    chosen = next;
  }
}

/** Keeps options that were chosen before, with their old name, even if they were changed since. */
export const withSavedOptions = (fields, answers) =>
  fields.map((field) => {
    const saved = (answers ?? []).find(
      ({ fieldId, type }) => type === 'SELECT' && field.type === type && fieldId === field.id,
    );
    if (!saved) return field;
    const option = field.options.find(({ id }) => id === saved.value);
    const kept = { ...option, id: saved.value, label: saved.text, isSaved: true };
    return {
      ...field,
      options: option
        ? field.options.map((item) => (item === option ? kept : item))
        : [...field.options, kept],
    };
  });
