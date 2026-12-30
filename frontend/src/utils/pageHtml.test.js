import { expect, it } from 'vitest';
import { completeHref, imageNameIn, isSafeHref, withMediaAddress } from './pageHtml.js';

it('only recognises our own images', () => {
  const name = '0b0e7f0e-3c50-4c7e-9d5e-2f6f4f1f0a11.png';
  expect(imageNameIn(`http://localhost:5000/api/v1/media/${name}`)).toBe(name);
  expect(imageNameIn('https://example.com/photo.png')).toBeNull();
  expect(imageNameIn(null)).toBeNull();
  expect(withMediaAddress(`<img src="/api/v1/media/${name}">`)).toContain(`/media/${name}`);
});

it.each([
  ['example.com/page', 'https://example.com/page'],
  ['me@example.com', 'mailto:me@example.com'],
  ['/legalization', '/legalization'],
  [' https://example.com ', 'https://example.com'],
])('completes the address %j', (input, address) => {
  expect(completeHref(input)).toBe(address);
  expect(isSafeHref(address)).toBe(true);
});

it.each(['javascript:alert(1)', 'data:text/html,x', '//evil.example', '/\\evil.example', 'words', ''])(
  'refuses the address %j',
  (address) => expect(isSafeHref(completeHref(address))).toBe(false),
);
