import { formatDays } from '../../utils/dates.js';
import { isFile } from '../../utils/formRules.js';
import { formatMoney } from '../../utils/money.js';
import { formatCount } from '../../utils/pricing.js';
import {
  CallToAction,
  Contact,
  Documents,
  Eligibility,
  Overview,
  Pricing,
  Related,
  Text,
} from './contents.jsx';
import { FaqList, PointGrid, PointList, ReviewList, ValueList } from './lists.jsx';
import { fromDocument, fromFaq, fromField, fromReview, fromStep } from './records.js';

/** The records of the page, when the section shows them, followed by its own entries. */
const entries = (section, records) => [...(section.showsRecords ? records : []), ...section.items];
const list = (items) => (items.length > 0 ? { items } : null);

function readOverview(section, data) {
  const groups = section.showsRecords ? data.texts : [];
  return section.text || groups.length > 0 ? { html: section.text, groups } : null;
}

function readDocuments(section, data) {
  const items = entries(section, data.documents.map(fromDocument));
  // The other questions of the form, such as a name, are not documents.
  const uploads = section.showsRecords ? data.fields.filter(isFile).map(fromField) : [];
  return items.length + uploads.length > 0 ? { items, uploads } : null;
}

function readEligibility(section, data) {
  const { name, requirements, legalizationType } = (section.showsRecords && data.destination) || {};
  const hasRecords = Boolean(requirements || legalizationType);
  if (!hasRecords && section.items.length === 0) return null;
  return {
    requirements,
    legalizationType,
    items: section.items,
    title: hasRecords ? `Requirements for ${name}` : null,
  };
}

const toTime = ({ id, name, description, daysMin, daysMax, total, currency }) => ({
  id,
  title: name,
  duration: formatDays(daysMin, daysMax),
  text: [description, total && `${formatMoney(total, currency)} in total for ${formatCount(1)}`]
    .filter(Boolean)
    .join('\n'),
});

function readPricing(section, { quote }) {
  // Without a price it offers a custom quote.
  const isShown = Boolean(section.showsRecords && quote?.isOffered);
  if (!isShown && section.items.length === 0) return null;
  return { quote: isShown ? quote : null, items: section.items };
}

function readRelated(section, data) {
  const chosen = section.services ?? [];
  const groups = [
    ...(section.showsRecords ? data.links : []),
    ...(chosen.length > 0 ? [{ title: 'Other services', services: chosen }] : []),
  ];
  if (groups.length === 0) return null;
  // One group needs no title of its own: the section already has one.
  const hasOneTitle = groups.length === 1;
  return { groups, hasOneTitle, title: hasOneTitle && chosen.length === 0 ? groups[0].title : null };
}

/**
 * How each type of section is shown on the website. To add one, see constants/sectionTypes.js.
 *
 * read(section, data): what is inside, or null when there is nothing to show. It may return a title,
 *                      which is used while the section has none.
 * View:                draws it, from { section, data, content }
 * layout:              see SectionFrame.jsx
 */
export const SECTIONS = {
  overview: { read: readOverview, View: Overview },
  documents: { read: readDocuments, View: Documents, layout: 'split' },
  eligibility: { read: readEligibility, View: Eligibility, layout: 'split' },
  'how-it-works': {
    read: ({ items }) => list(items),
    View: ({ content }) => PointGrid({ ...content, isNumbered: true }),
  },
  steps: {
    read: (section, data) => list(entries(section, data.steps.map(fromStep))),
    View: ({ content }) => PointList({ ...content, isNumbered: true }),
    layout: 'split',
  },
  timeline: {
    read: (section, { quote }) =>
      list(entries(section, (quote?.isOffered ? quote.processingOptions : []).map(toTime))),
    View: ({ content }) => ValueList({ ...content, valueName: 'duration' }),
    layout: 'split',
  },
  pricing: { read: readPricing, View: Pricing, layout: 'split' },
  benefits: { read: ({ items }) => list(items), View: ({ content }) => PointGrid(content) },
  'rich-text': { read: ({ text }) => (text ? { html: text } : null), View: Text },
  'image-text': { read: ({ text }) => (text ? { html: text } : null), View: Text, layout: 'media' },
  faqs: {
    read: (section, data) => list(entries(section, data.faqs.map(fromFaq))),
    View: ({ content }) => FaqList(content),
    layout: 'split',
  },
  reviews: {
    // Only approved ones. Older pages may still have some that were typed in.
    read: ({ showsRecords }, data) => list(showsRecords ? data.reviews.map(fromReview) : []),
    View: ({ content }) =>
      ReviewList({ ...content, className: 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3' }),
  },
  related: { read: readRelated, View: Related },
  cta: {
    read: ({ showsApply, showsContact }) => (showsApply || showsContact ? {} : null),
    View: CallToAction,
    layout: 'banner',
  },
  contact: { read: ({ showsForm }) => (showsForm ? {} : null), View: Contact, layout: 'split' },
};

/** Whether a section shows something even without the content that belongs to its type. */
export const hasOwnContent = ({ subtitle, description, images, buttons }) =>
  Boolean(subtitle || description) || images.length + buttons.length > 0;
