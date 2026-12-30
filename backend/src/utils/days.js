// The company works in India, so a price that starts on a day starts at midnight there.
const inIndia = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The current day, such as "2026-12-29". Days in this form can be compared as text. */
export const today = () => inIndia.format(new Date());

/** Turns a DATE column into a day. */
export const toDay = (date) => (date instanceof Date ? date.toISOString().slice(0, 10) : date);

/** Turns a day into the value of a DATE column. */
export const toDate = (day) => (typeof day === 'string' ? new Date(`${day}T00:00:00Z`) : day);
