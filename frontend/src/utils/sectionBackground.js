import { imageUrl } from './images.js';

const NAVY = '#06234b';

/** Relative luminance, as in the WCAG contrast formula. */
function luminance(hex) {
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
const contrast = (a, b) => {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
};

/** Whether white text is easier to read on a colour than navy text. */
export const needsLightText = (color) => contrast(color, '#ffffff') > contrast(color, NAVY);

/**
 * The look of a section: { className, style }. The on-dark and on-light classes in index.css set the
 * brand colours for what is inside, so components need not know their background.
 */
export function sectionBackground({ style, color, image } = {}) {
  if (style === 'light') return { className: 'bg-mist' };
  if (style === 'dark') return { className: 'on-dark bg-background text-primary' };
  if (style === 'brand') {
    return {
      className: 'on-dark text-primary',
      style: { background: `linear-gradient(120deg, ${NAVY}, #005b9f)` },
    };
  }
  if (style === 'color' && color) {
    return {
      className: `on-color ${needsLightText(color) ? 'on-dark' : 'on-light'} text-primary`,
      style: { '--background': color, background: color },
    };
  }
  if (style === 'image' && image) {
    // The navy layer keeps white text readable on any picture.
    const layer = 'linear-gradient(rgb(6 35 75 / 0.78), rgb(6 35 75 / 0.78))';
    return {
      className: 'on-dark on-color text-primary',
      style: { background: `${layer}, url("${imageUrl(image)}") center / cover ${NAVY}` },
    };
  }
  return { className: '' };
}
