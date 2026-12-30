// Values match legalization.validation.js and legalization.pricing.js in the backend.

export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SAR', 'QAR', 'CAD', 'AUD', 'SGD'].map(
  (code) => ({ id: code, name: code }),
);

export const PRICE_MODES = [
  { id: 'FIXED', name: 'Fixed price' },
  { id: 'CUSTOM_QUOTE', name: 'Request Custom Quote' },
];

export const CHARGE_TYPES = [
  { id: 'SERVICE', name: 'Service fee' },
  { id: 'GOVERNMENT', name: 'Government or authority fee' },
  { id: 'VERIFICATION', name: 'Verification fee' },
  { id: 'TRANSLATION', name: 'Translation fee' },
  { id: 'COURIER', name: 'Courier or delivery fee' },
  { id: 'PROCESSING', name: 'Processing fee' },
  { id: 'ADDITIONAL', name: 'Additional charge' },
];

export const CHARGE_PER = [
  { id: 'DOCUMENT', name: 'Per document' },
  { id: 'APPLICATION', name: 'Once per application' },
];
export const PER_PAGE = { id: 'PAGE', name: 'Per translated page' };

export const DISCOUNT_KINDS = [
  { id: 'PERCENT', name: 'Percentage' },
  { id: 'AMOUNT', name: 'Fixed amount' },
];

export const DISCOUNT_BASES = [
  { id: 'SERVICE', name: 'The service fee' },
  { id: 'ALL', name: 'Everything before tax' },
];

export const MAX_DOCUMENTS = 1000;
