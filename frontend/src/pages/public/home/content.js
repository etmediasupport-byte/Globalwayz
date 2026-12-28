export const STEPS = [
  {
    title: 'Choose your trip',
    text: 'Pick where you are going and why. That decides which visa you need.',
  },
  {
    title: 'Add travellers and documents',
    text: 'Fill in one set of details per traveller and upload the papers on your list.',
  },
  {
    title: 'We check the file',
    text: 'We look for missing pages, unclear scans and details that do not match.',
  },
  {
    title: 'Submit and follow it',
    text: 'Your application goes in, and you can see its status until there is a decision.',
  },
];

const ALWAYS = ['Passport', 'Recent passport-size photo', 'Completed application form'];

// General guidance only. Real, country-specific lists will come from the visa requirements module.
export const VISA_TYPES = [
  {
    id: 'tourist',
    label: 'Tourist',
    purpose: 'Holidays and sightseeing',
    documents: [...ALWAYS, 'Travel itinerary', 'Hotel bookings', 'Recent bank statements'],
  },
  {
    id: 'business',
    label: 'Business',
    purpose: 'Meetings, trade fairs and client visits',
    documents: [
      ...ALWAYS,
      'Invitation letter from the host company',
      'Letter from your employer',
      'Recent bank statements',
    ],
  },
  {
    id: 'student',
    label: 'Student',
    purpose: 'Full-time courses and exchange terms',
    documents: [
      ...ALWAYS,
      'Admission letter',
      'Academic certificates',
      'Proof of funds for fees and living costs',
    ],
  },
  {
    id: 'work',
    label: 'Work',
    purpose: 'Employment with a company abroad',
    documents: [
      ...ALWAYS,
      'Job offer or contract',
      'Qualification certificates',
      'Work permit or sponsorship, where required',
    ],
  },
  {
    id: 'family',
    label: 'Family visit',
    purpose: 'Staying with relatives or friends',
    documents: [
      ...ALWAYS,
      'Invitation letter from your host',
      'Proof of relationship',
      'Recent bank statements',
    ],
  },
  {
    id: 'transit',
    label: 'Transit',
    purpose: 'Passing through on the way to another country',
    documents: [...ALWAYS, 'Confirmed onward ticket', 'Visa for your final destination, if needed'],
  },
];

export const QUESTIONS = [
  {
    question: 'Does applying through Globalwayz guarantee a visa?',
    answer:
      'No. Only the embassy, consulate or immigration authority can approve a visa. What we do is help you send a complete and consistent application.',
  },
  {
    question: 'When should I apply?',
    answer:
      'As soon as your dates are clear. Processing times differ by country and season, so check them before you pay for travel you cannot cancel.',
  },
  {
    question: 'How long must my passport be valid?',
    answer:
      'Many countries ask for at least six months of validity beyond your travel dates, plus blank pages. Check the rule for your destination, and renew first if you are close to the limit.',
  },
  {
    question: 'Can I apply for my family together?',
    answer:
      'Yes. One application order can include several travellers. Each person still needs their own details and documents.',
  },
];
