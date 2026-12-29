export const APPLICATION_STATUSES = [
  { id: 'PENDING', name: 'Pending', tone: 'waiting' },
  { id: 'PROCESSING', name: 'Processing', tone: 'busy' },
  { id: 'COMPLETED', name: 'Completed', tone: 'good' },
  { id: 'CANCELLED', name: 'Cancelled', tone: 'quiet' },
];

export const ENQUIRY_STATUSES = [
  { id: 'NEW', name: 'New', tone: 'waiting' },
  { id: 'CONTACTED', name: 'Contacted', tone: 'busy' },
  { id: 'CONVERTED', name: 'Became an application', tone: 'good' },
  { id: 'CLOSED', name: 'Closed', tone: 'quiet' },
];

export const ARCHIVED = { id: 'archived', name: 'Archived' };
