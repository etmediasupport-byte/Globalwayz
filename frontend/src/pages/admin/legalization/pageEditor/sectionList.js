import { sectionType } from '../../../../constants/sectionTypes.js';

/*
 * Changes to the sections of a page. Nothing here changes its arguments. The settings are the same
 * as in the backend's cms.sections.js, which fills in what is missing and refuses what is unknown.
 */

let count = 0;
/** Unique within a page. crypto.randomUUID is missing on addresses without https. */
export const newId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}-${(count += 1)}`;

const OPTIONS = {
  hero: { showsCalculator: true },
  'image-text': { imageSide: 'left' },
  related: { serviceIds: [] },
  cta: { showsApply: true, showsContact: true },
  contact: { showsForm: true },
};

export function newSection(typeId) {
  const type = sectionType(typeId);
  return {
    id: newId(),
    type: typeId,
    isVisible: true,
    title: '',
    subtitle: '',
    description: '',
    icon: '',
    images: [],
    buttons: [],
    background: { style: 'none', color: '', image: '' },
    ...(type.hasText && { text: null }),
    ...(type.items && { items: [] }),
    ...(type.records && { showsRecords: true }),
    ...OPTIONS[typeId],
  };
}

const EMPTY = { checkbox: false, rating: 5 };
export const newItem = ({ fields, initial }) => ({
  id: newId(),
  title: '',
  text: '',
  ...Object.fromEntries(fields.map(({ name, kind }) => [name, EMPTY[kind] ?? ''])),
  ...initial,
});
export const newButton = () => ({ id: newId(), label: '', href: '', style: 'primary', isNewTab: false });

export const move = (list, from, to) => {
  if (to < 0 || to >= list.length) return list;
  const result = [...list];
  result.splice(to, 0, ...result.splice(from, 1));
  return result;
};
export const insertAt = (list, index, item) => list.toSpliced(index, 0, item);
export const change = (list, id, values) =>
  list.map((item) => (item.id === id ? { ...item, ...values } : item));

const withNewIds = (items) => items.map((item) => ({ ...item, id: newId() }));

/** The copy comes right after the original. */
export function duplicate(sections, id) {
  const index = sections.findIndex((section) => section.id === id);
  const copy = structuredClone(sections[index]);
  return insertAt(sections, index + 1, {
    ...copy,
    id: newId(),
    buttons: withNewIds(copy.buttons),
    ...(copy.items && { items: withNewIds(copy.items) }),
  });
}

export const nameOf = (section) => section.title.trim() || sectionType(section.type).name;

/** Whether customers cannot see it because nothing is filled in. Records may still fill the others. */
export function isEmpty(section) {
  const { type, subtitle, description, images, buttons, items = [], serviceIds = [] } = section;
  if (type === 'hero' || sectionType(type).isShared) return false;
  if (['showsRecords', 'showsForm', 'showsApply', 'showsContact'].some((key) => section[key])) {
    return false;
  }
  return (
    !subtitle.trim() &&
    !description.trim() &&
    !section.text &&
    [images, buttons, items, serviceIds].every((list) => list.length === 0)
  );
}

/** Addresses for buttons: the sections of this page, then other pages. */
export function linkSuggestions(sections) {
  const counts = {};
  const anchors = sections.map((section) => {
    counts[section.type] = (counts[section.type] ?? 0) + 1;
    const suffix = counts[section.type] > 1 ? `-${counts[section.type]}` : '';
    return section.isVisible && { href: `#${section.type}${suffix}`, name: nameOf(section) };
  });
  return [
    ...anchors.filter(Boolean),
    { href: '/apply', name: 'Apostille application' },
    { href: '/contact', name: 'Contact us' },
    { href: '/register', name: 'Create an account' },
    { href: '/legalization', name: 'All services' },
  ];
}
