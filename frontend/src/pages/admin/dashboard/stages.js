export const STAGES = [
  { key: 'started', label: 'Started', hint: 'Form not finished' },
  { key: 'collecting', label: 'Collecting', hint: 'Waiting for documents' },
  { key: 'checking', label: 'Checking', hint: 'With our staff' },
  { key: 'submitted', label: 'Submitted', hint: 'With the embassy' },
  { key: 'decided', label: 'Decided', hint: 'This month' },
];

export const STAGE_LABELS = Object.fromEntries(STAGES.map(({ key, label }) => [key, label]));
