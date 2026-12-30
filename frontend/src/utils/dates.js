const dateTime = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

export const formatDateTime = (value) => dateTime.format(new Date(value));

const date = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' });

export const formatDate = (value) => date.format(new Date(value));

export const formatDays = (min, max) =>
  min === max ? `${min} ${min === 1 ? 'day' : 'days'}` : `${min} to ${max} days`;
