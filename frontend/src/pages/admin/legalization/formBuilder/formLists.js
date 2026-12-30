const isCurrent = ({ archivedAt }) => !archivedAt;

/** The lists that fields can offer, for dropdowns in the form builder. */
export const optionsIn = (references, optionListId) =>
  references.options
    .filter(isCurrent)
    .filter((option) => option.isActive && option.optionListId === optionListId)
    .map(({ id, label }) => ({ id, name: label }));

export const placesIn = (references, type) =>
  (type === 'COUNTRY' ? references.countries : references.states)
    .filter(isCurrent)
    .map(({ id, name, fullName }) => ({ id, name: fullName ?? name }));

/** A group that is already chosen stays visible, also after it was archived. */
export const groupsIn = (references, chosenId) =>
  references.optionLists.filter((list) => isCurrent(list) || list.id === chosenId);
