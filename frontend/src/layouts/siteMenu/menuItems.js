export const hasPanel = ({ children }) => children.length > 0;

/** Whether the item, or anything inside it, is the page being shown. */
export const isCurrentItem = (item, pathname) =>
  item.to === pathname || item.children.some((child) => isCurrentItem(child, pathname));

const MANY = 8;

/** Whether the panel needs the full width of the header. */
export const isWidePanel = ({ children, featured }) =>
  featured.length > 0 || children.length > MANY || children.some(({ isGroup }) => isGroup);
