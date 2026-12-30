import { expect, it } from 'vitest';
import { needsLightText, sectionBackground } from './sectionBackground.js';

it('chooses the text colour that reads best', () => {
  expect(['#000000', '#06234b', '#b42318', '#6b3fa0'].map(needsLightText)).toEqual([true, true, true, true]);
  expect(['#ffffff', '#fff3a3', '#00c4b3'].map(needsLightText)).toEqual([false, false, false]);
});

it('stays white until the chosen colour or picture is there', () => {
  expect(sectionBackground({ style: 'color', color: '' })).toEqual({ className: '' });
  expect(sectionBackground({ style: 'image', image: '' })).toEqual({ className: '' });
  expect(sectionBackground({ style: 'color', color: '#000000' }).className).toContain('on-dark');
  expect(sectionBackground({ style: 'color', color: '#ffffff' }).className).toContain('on-light');
});
