const link = (label, to) => ({
  id: to,
  label,
  to,
  children: [],
  featured: [],
  placement: 'TOP_BAR',
  isInFooter: true,
});

/** Shown while the menu of the admin is loading, and when it cannot be loaded. */
export const FALLBACK_MENU = Object.freeze([
  link('How it works', '/#how-it-works'),
  link('Visa documents', '/#documents'),
  link('Travel partners', '/#partners'),
  link('Questions', '/#questions'),
]);
