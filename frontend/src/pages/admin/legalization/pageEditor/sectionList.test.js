import { describe, expect, it } from 'vitest';
import { SECTION_TYPES } from '../../../../constants/sectionTypes.js';
import {
  change,
  duplicate,
  insertAt,
  isEmpty,
  linkSuggestions,
  move,
  nameOf,
  newItem,
  newSection,
} from './sectionList.js';

const ids = (list) => list.map(({ id }) => id);

describe('the list of sections', () => {
  const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

  it('moves, adds and changes without touching the original', () => {
    expect(ids(move(list, 0, 2))).toEqual(['b', 'c', 'a']);
    expect(ids(move(list, 2, 0))).toEqual(['c', 'a', 'b']);
    expect(move(list, 0, -1)).toBe(list);
    expect(move(list, 2, 3)).toBe(list);
    expect(ids(insertAt(list, 1, { id: 'x' }))).toEqual(['a', 'x', 'b', 'c']);
    expect(change(list, 'b', { title: 'T' })[1]).toEqual({ id: 'b', title: 'T' });
    expect(ids(list)).toEqual(['a', 'b', 'c']);
  });

  it('gives a copy its own ids, so changing it leaves the original alone', () => {
    const faqs = {
      ...newSection('faqs'),
      items: [{ id: 'i1', title: 'Q', text: 'A' }],
      buttons: [{ id: 'b1', label: 'Go' }],
    };
    const [original, copy, last] = duplicate([faqs, list[0]], faqs.id);
    expect(original).toBe(faqs);
    expect(last).toBe(list[0]);
    expect(copy.items[0]).toMatchObject({ title: 'Q', text: 'A' });
    const all = [faqs, copy].flatMap((section) => [section, ...section.items, ...section.buttons]);
    expect(new Set(ids(all)).size).toBe(all.length);
  });

  it('starts every type with all its settings', () => {
    for (const { id, items } of SECTION_TYPES) {
      const section = newSection(id);
      expect(section).toMatchObject({ type: id, isVisible: true, buttons: [], images: [] });
      expect(Boolean(section.items)).toBe(Boolean(items));
      expect(nameOf(section)).not.toBe('');
      if (items) items.fields.forEach(({ name }) => expect(newItem(items)).toHaveProperty(name));
    }
    expect(newItem(SECTION_TYPES.find(({ id }) => id === 'documents').items).isRequired).toBe(true);
  });

  it('tells which sections are empty', () => {
    // Filled from the standard page.
    expect(isEmpty(newSection('benefits'))).toBe(false);
    const steps = { ...newSection('steps'), showsRecords: false };
    expect(isEmpty(steps)).toBe(true);
    expect(isEmpty({ ...steps, items: [{}] })).toBe(false);
    expect(isEmpty(newSection('rich-text'))).toBe(true);
    // These may be filled from elsewhere.
    expect(isEmpty(newSection('faqs'))).toBe(false);
    expect(isEmpty({ ...newSection('faqs'), showsRecords: false })).toBe(true);
    expect(isEmpty(newSection('contact'))).toBe(false);
    expect(isEmpty(newSection('cta'))).toBe(false);
    expect(isEmpty({ ...newSection('cta'), showsApply: false, showsContact: false })).toBe(true);
  });

  it('suggests the visible sections as links, numbered as on the website', () => {
    const hidden = { ...newSection('faqs'), isVisible: false };
    const links = linkSuggestions([newSection('contact'), hidden, newSection('contact')]);
    expect(links.map(({ href }) => href).slice(0, 2)).toEqual(['#contact', '#contact-2']);
    expect(links.map(({ href }) => href)).not.toContain('#faqs');
  });
});
