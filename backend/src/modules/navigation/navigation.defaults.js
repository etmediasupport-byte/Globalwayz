const NO_RECORD = {
  label: '',
  description: '',
  icon: null,
  url: '',
  isNewTab: false,
  isVisible: true,
  recordId: null,
  placement: 'MAIN',
  isInFooter: false,
  showsFeatured: false,
  children: [],
};
const item = (number, type, label, extra) => ({
  ...NO_RECORD,
  id: `6e617600-0000-4000-8000-${String(number).padStart(12, '0')}`,
  type,
  label,
  ...extra,
});
const VISA = { placement: 'TOP_BAR', isInFooter: true };

/** The menus until an admin saves others. */
export const DEFAULT_MENU = [
  item(1, 'LINK', 'How it works', { url: '/#how-it-works', ...VISA }),
  item(2, 'LINK', 'Visa documents', { url: '/#documents', ...VISA }),
  item(3, 'LINK', 'Travel partners', { url: '/#partners', ...VISA }),
  item(4, 'LINK', 'Questions', { url: '/#questions', ...VISA }),
  item(5, 'LINK', 'Apostille Application', { url: '/apply', isInFooter: true }),
  item(6, 'SERVICE_TYPES', 'Apostille Services', {
    url: '/legalization',
    isInFooter: true,
    showsFeatured: true,
  }),
  item(7, 'ALL_STATES', 'States'),
  item(8, 'ALL_CATEGORIES', 'Documents'),
  item(9, 'ALL_COUNTRIES', 'Countries'),
  item(10, 'LINK', 'Contact Us', { url: '/contact', isInFooter: true }),
];
