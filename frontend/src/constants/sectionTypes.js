import {
  CalendarClock,
  CircleHelp,
  FileText,
  Files,
  GalleryVertical,
  Heading,
  IndianRupee,
  Link2,
  ListChecks,
  ListOrdered,
  Megaphone,
  MessageCircle,
  PanelLeft,
  Route,
  Star,
  ThumbsUp,
} from 'lucide-react';

const TITLE = { name: 'title', label: 'Title' };
const TEXT = { name: 'text', label: 'Text', kind: 'textarea' };
const ICON = { name: 'icon', label: 'Icon', kind: 'icon' };
const DURATION = { name: 'duration', label: 'Time it takes', placeholder: '3 to 5 days', maxLength: 100 };

/**
 * The sections a page can have, for the page builder. Each needs a schema with the same id in the
 * backend's cms.sections.js, and a component in components/sections/registry.js.
 *
 * autoTitle: used while the title is empty
 * records:   what the section can take from elsewhere in the dashboard
 * isShared:  without entries of its own, it shows those of the standard page
 * items:     its repeating entries. New entries start with initial.
 */
export const SECTION_TYPES = Object.freeze([
  {
    id: 'hero',
    name: 'Hero with cost calculator',
    icon: GalleryVertical,
    hint: 'The top of the page, with a price calculator.',
    autoTitle: 'Title of the page',
  },
  {
    id: 'overview',
    name: 'Service overview',
    icon: FileText,
    hint: 'What the service is, with formatted text.',
    records: 'the texts and lists from Detailed Content',
    hasText: true,
  },
  {
    id: 'documents',
    name: 'Documents required',
    icon: Files,
    hint: 'A checklist of documents.',
    autoTitle: 'Documents you will need',
    records: 'the documents set for this service and place, and the questions on its form',
    items: {
      name: 'Documents',
      one: 'document',
      fields: [
        { ...TITLE, label: 'Document' },
        { ...TEXT, label: 'Details' },
        ICON,
        { name: 'isRequired', label: 'Required', kind: 'checkbox' },
      ],
      initial: { isRequired: true },
    },
  },
  {
    id: 'eligibility',
    name: 'Eligibility and requirements',
    icon: ListChecks,
    hint: 'Who can apply, and what a country asks for.',
    autoTitle: 'Eligibility and requirements',
    records: 'the requirements of the destination country',
    items: { name: 'Requirements', one: 'requirement', fields: [TITLE, TEXT, ICON] },
  },
  {
    id: 'how-it-works',
    name: 'How it works',
    icon: Route,
    hint: 'A short overview in a few stages, side by side.',
    isShared: true,
    autoTitle: 'How it works',
    items: { name: 'Stages', one: 'stage', fields: [TITLE, TEXT, ICON] },
  },
  {
    id: 'steps',
    name: 'Step-by-step process',
    icon: ListOrdered,
    hint: 'Every step in detail, one below the other.',
    autoTitle: 'Step by step',
    records: 'the steps from Detailed Content',
    items: {
      name: 'Steps',
      one: 'step',
      fields: [
        TITLE,
        TEXT,
        DURATION,
        ICON,
        { name: 'image', label: 'Picture', kind: 'image' },
      ],
    },
  },
  {
    id: 'timeline',
    name: 'Processing timeline',
    icon: CalendarClock,
    hint: 'How long it takes.',
    autoTitle: 'How long it takes',
    records: 'the processing times set for this service and place',
    items: { name: 'Times', one: 'time', fields: [TITLE, DURATION, TEXT] },
  },
  {
    id: 'pricing',
    name: 'Pricing information',
    icon: IndianRupee,
    hint: 'What it costs.',
    autoTitle: 'What it costs',
    records: 'the current price for this service and place',
    items: {
      name: 'Prices',
      one: 'price',
      fields: [TITLE, { name: 'price', label: 'Price', placeholder: '₹1,500', maxLength: 100 }, TEXT],
    },
  },
  {
    id: 'benefits',
    name: 'Benefits and why choose us',
    icon: ThumbsUp,
    hint: 'Reasons to choose Globalwayz.',
    isShared: true,
    autoTitle: 'Why choose us',
    items: { name: 'Benefits', one: 'benefit', fields: [TITLE, TEXT, ICON] },
  },
  {
    id: 'rich-text',
    name: 'Custom text',
    icon: Heading,
    hint: 'Anything you like: headings, lists, tables and pictures.',
    hasText: true,
  },
  {
    id: 'image-text',
    name: 'Image and text',
    icon: PanelLeft,
    hint: 'A picture next to a text.',
    hasText: true,
  },
  {
    id: 'faqs',
    name: 'Frequently asked questions',
    icon: CircleHelp,
    hint: 'Questions that open to show the answer.',
    autoTitle: 'Questions and answers',
    records: 'the questions set for this service and place, or the general ones of the main page',
    items: {
      name: 'Questions',
      one: 'question',
      fields: [
        { ...TITLE, label: 'Question' },
        { ...TEXT, label: 'Answer' },
      ],
    },
  },
  {
    id: 'reviews',
    name: 'Customer reviews',
    icon: Star,
    hint: 'What customers say.',
    autoTitle: 'What customers say',
    records: 'the reviews set for this service and place, or the general ones of the main page',
    items: {
      name: 'Reviews',
      one: 'review',
      fields: [
        { ...TITLE, label: 'Name of the customer' },
        { name: 'rating', label: 'Stars', kind: 'rating' },
        { ...TEXT, label: 'Review' },
      ],
      initial: { rating: 5 },
    },
  },
  {
    id: 'related',
    name: 'Related services',
    icon: Link2,
    hint: 'Links to other services and places.',
    autoTitle: 'Related services',
    records: 'links to the documents, destinations and places of this page, and to services of the same category',
  },
  {
    id: 'cta',
    name: 'Apply Now and Contact',
    icon: Megaphone,
    hint: 'A band with buttons to apply and to ask a question.',
    autoTitle: 'Ready to apply?',
  },
  {
    id: 'contact',
    name: 'Question form',
    icon: MessageCircle,
    hint: 'A form for questions, with buttons if you like.',
    autoTitle: 'Ask us a question',
  },
]);

export const sectionType = (id) => SECTION_TYPES.find((type) => type.id === id);
