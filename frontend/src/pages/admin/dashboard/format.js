const number = new Intl.NumberFormat('en-IN');
const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});
const shortDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const longDate = new Intl.DateTimeFormat('en-IN', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

export const formatNumber = (value) => number.format(value);
export const formatRupees = (value) => rupees.format(value);
export const formatShortDate = (value) => shortDate.format(new Date(value));
export const formatToday = () => longDate.format(new Date());
