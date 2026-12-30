/** What the website does with a status of an enquiry or application, whatever it is called. */
export const STAGES = [
  { id: 'NEW', name: 'New', tone: 'waiting', description: 'Nobody has worked with it yet.' },
  {
    id: 'WAITING',
    name: 'Waiting',
    tone: 'waiting',
    description: 'Something is needed before you can go on.',
  },
  { id: 'WORKING', name: 'In progress', tone: 'busy', description: 'Your team works on it.' },
  {
    id: 'COMPLETED',
    name: 'Completed',
    tone: 'good',
    description: 'Finished. The customer can be asked for a review.',
  },
  {
    id: 'CLOSED',
    name: 'Closed',
    tone: 'quiet',
    description: 'Ended without a result. The customer cannot write or continue any more.',
  },
];

export const REVIEW_STATUSES = [
  { id: 'PENDING', name: 'Waiting', tone: 'waiting' },
  { id: 'APPROVED', name: 'Approved', tone: 'good' },
  { id: 'REJECTED', name: 'Rejected', tone: 'quiet' },
];

export const REQUEST_STATUSES = [
  { id: 'OPEN', name: 'Waiting for the customer', tone: 'waiting' },
  { id: 'SENT', name: 'To check', tone: 'busy' },
  { id: 'ACCEPTED', name: 'Accepted', tone: 'good' },
  { id: 'CANCELLED', name: 'Not needed', tone: 'quiet' },
];

export const ARCHIVED = { id: 'archived', name: 'Archived' };
