import { expect, it } from 'vitest';
import { isClosest, issuedIn } from './places.js';

it('uses the item made for the most specific place', () => {
  const service = {};
  const state = { originCountryId: 'india', stateId: 'kerala' };
  const destination = { countryId: 'uae' };
  const items = [service, state, destination];
  const used = (choices) => items.filter((item) => isClosest(item, items, choices));

  expect(used({ countryId: '', stateId: '' })).toEqual([service]);
  expect(used({ originCountryId: 'india', stateId: 'kerala' })).toEqual([state]);
  expect(used({ countryId: 'uae', originCountryId: 'india', stateId: 'kerala' })).toEqual([
    destination,
  ]);
  expect(used({ countryId: 'peru' })).toEqual([service]);
});

it('names the issuing place from small to large', () => {
  expect(issuedIn({ state: { name: 'Kerala' }, originCountry: { name: 'India' } })).toBe(
    'Kerala, India',
  );
  expect(issuedIn({})).toBe('');
});
