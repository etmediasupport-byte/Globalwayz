import { newGuid } from '../legalization/formBuilder/formModel.js';

/**
 * Item types. record: the list its record is chosen from. isList: filled in by itself.
 * canStandAlone: a single link, which is all that fits in the top bar.
 */
export const ITEM_TYPES = Object.freeze([
  { id: 'LINK', name: 'Custom link', canStandAlone: true },
  { id: 'GROUP', name: 'Group with a heading' },
  { id: 'SERVICE', name: 'One service', record: 'services', canStandAlone: true },
  { id: 'CATEGORY', name: 'One category with its services', record: 'categories' },
  { id: 'COUNTRY', name: 'One country', record: 'countries', canStandAlone: true },
  { id: 'STATE', name: 'One state', record: 'states', canStandAlone: true },
  { id: 'ALL_CATEGORIES', name: 'All services by category', isList: true },
  { id: 'SERVICE_TYPES', name: 'All services by type', isList: true },
  { id: 'ALL_COUNTRIES', name: 'All countries', isList: true },
  { id: 'ALL_STATES', name: 'All states', isList: true },
]);
export const typeOf = ({ type }) => ITEM_TYPES.find(({ id }) => id === type);

/** Matches navigation.validation.js in the backend. */
export const LEVELS = 4;

export const newItem = (placement = 'MAIN') => ({
  id: newGuid(),
  type: 'LINK',
  label: '',
  description: '',
  icon: null,
  url: '',
  isNewTab: false,
  isVisible: true,
  recordId: null,
  placement,
  isInFooter: false,
  showsFeatured: false,
  children: [],
});

export const flatten = (items) => items.flatMap((item) => [item, ...flatten(item.children)]);
export const findItem = (items, id) => flatten(items).find((item) => item.id === id);
export const parentOf = (items, id) =>
  flatten(items).find(({ children }) => children.some((child) => child.id === id));

const levelsIn = ({ children }) => 1 + Math.max(0, ...children.map(levelsIn));
const levelOf = (items, id) => {
  const parent = parentOf(items, id);
  return parent ? 1 + levelOf(items, parent.id) : 1;
};
export const canAddInside = (items, id) => levelOf(items, id) < LEVELS;

export const changeItem = (items, id, change) =>
  items.map((item) =>
    item.id === id
      ? { ...item, ...change }
      : { ...item, children: changeItem(item.children, id, change) },
  );

export const removeItem = (items, id) =>
  items
    .filter((item) => item.id !== id)
    .map((item) => ({ ...item, children: removeItem(item.children, id) }));

/** Adds the item as the last one inside a parent, or at the top when there is none. */
export function addItem(items, item, parentId) {
  if (!parentId) return [...items, item];
  return changeItem(items, parentId, {
    children: [...findItem(items, parentId).children, item],
  });
}

function moved(list, from, to) {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** Changes the order inside a parent, or inside the top bar or main menu. */
export function reorder(items, { parentId, placement }, from, to) {
  if (parentId) {
    return changeItem(items, parentId, {
      children: moved(findItem(items, parentId).children, from, to),
    });
  }
  const inList = (item) => item.placement === placement;
  return [
    ...items.filter((item) => !inList(item)),
    ...moved(items.filter(inList), from, to),
  ];
}

/** target: TOP_BAR, MAIN or the id of the new parent. */
export function moveItem(items, id, target) {
  const item = findItem(items, id);
  const isTop = target === 'TOP_BAR' || target === 'MAIN';
  return addItem(
    removeItem(items, id),
    { ...item, placement: isTop ? target : 'MAIN' },
    isTop ? null : target,
  );
}

export const placeOf = (items, item) => parentOf(items, item.id)?.id ?? item.placement;

/** Where the item can go, as options for a dropdown. */
export function placesFor(items, item, nameOf) {
  const own = new Set(flatten([item]).map(({ id }) => id));
  const inside = (list, level, path) =>
    list
      .filter(({ id }) => !own.has(id))
      .flatMap((parent) => {
        const name = `${path} > ${nameOf(parent)}`;
        const fits = level + levelsIn(item) <= LEVELS && parent.placement === 'MAIN';
        return [
          ...(fits ? [{ id: parent.id, name }] : []),
          ...inside(parent.children, level + 1, name),
        ];
      });
  const fitsTopBar = typeOf(item).canStandAlone && item.children.length === 0;
  return [
    { id: 'MAIN', name: 'Main menu' },
    ...(fitsTopBar ? [{ id: 'TOP_BAR', name: 'Top bar' }] : []),
    ...inside(items, 1, 'Main menu'),
  ];
}

/** Turns the messages of the API into { [itemId]: { [field]: message } }. "menu" is all of it. */
export function problemsById(items, details) {
  const problems = {};
  for (const { field, message } of details) {
    // Such as body.items.0.children.2.url
    const parts = field.split('.').slice(2);
    let list = items;
    let item;
    while (list && /^\d+$/.test(parts[0])) {
      item = list[parts.shift()];
      list = parts[0] === 'children' ? item?.children : null;
      if (list && parts.length > 1) parts.shift();
    }
    const id = item?.id ?? 'menu';
    problems[id] = { ...problems[id], [parts[0] ?? 'label']: message };
  }
  return problems;
}
