import { expect, it } from 'vitest';
import { buildCatalogue } from './catalogue.js';

it('nests subcategories and services, and leaves out empty categories', () => {
  const categories = [
    { id: 'a', parentId: null },
    { id: 'b', parentId: 'a' },
    { id: 'empty', parentId: null },
    // Its own parent is hidden, so it is listed at the top.
    { id: 'c', parentId: 'hidden' },
  ];
  const services = [
    { id: '1', categoryId: 'b', parentId: null },
    { id: '2', categoryId: 'a', parentId: '1' },
    { id: '3', categoryId: 'c', parentId: 'hidden' },
  ];
  const result = buildCatalogue(categories, services);

  expect(result.map(({ id }) => id)).toEqual(['a', 'c']);
  expect(result[0].services).toEqual([]);
  expect(result[0].subcategories[0].services[0]).toMatchObject({ id: '1', children: [{ id: '2' }] });
  expect(result[1].services[0].id).toBe('3');
});
