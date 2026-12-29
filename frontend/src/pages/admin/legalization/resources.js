import { SERVICE_TYPES, serviceTypeName } from '../../../constants/serviceTypes.js';
import { formatDays } from '../../../utils/dates.js';
import { formatMoney } from '../../../utils/money.js';

// Values match the enums in backend/prisma/schema.prisma.
const SECTION_TYPES = [
  { id: 'INTRO', name: 'Page title and introduction' },
  { id: 'TEXT', name: 'Text' },
  { id: 'LIST', name: 'List' },
  { id: 'STEPS', name: 'Numbered steps' },
];
const FIELD_TYPES = [
  { id: 'TEXT', name: 'Short text' },
  { id: 'TEXTAREA', name: 'Long text' },
  { id: 'NUMBER', name: 'Number' },
  { id: 'EMAIL', name: 'Email' },
  { id: 'PHONE', name: 'Phone number' },
  { id: 'DATE', name: 'Date' },
  { id: 'CHECKBOX', name: 'Checkbox' },
  { id: 'SELECT', name: 'Dropdown' },
  { id: 'FILE', name: 'File upload' },
];
const nameIn = (types, id) => types.find((type) => type.id === id)?.name;

const EVENTS = [
  { id: 'ENQUIRY_TEAM', name: 'New enquiry, to your team' },
  { id: 'ENQUIRY_CUSTOMER', name: 'New enquiry, to the customer' },
  { id: 'APPLICATION_CREATED', name: 'Application created, to the customer' },
  { id: 'APPLICATION_UPDATED', name: 'Application updated, to the customer' },
];
const RATINGS = [5, 4, 3, 2, 1].map((rating) => ({ id: rating, name: `${rating} out of 5` }));

// onCopy: what Duplicate does with a value that must be unique.
const NAME = { name: 'name', label: 'Name', onCopy: 'rename' };
const ORDER = {
  name: 'sortOrder',
  label: 'Position',
  initial: 0,
  inputMode: 'numeric',
  hint: 'Lower numbers come first. Equal numbers are sorted by name.',
};
const ACTIVE = { name: 'isActive', label: 'Active', kind: 'checkbox', initial: true };
const PUBLISHED = {
  name: 'isActive',
  label: 'Publish on the website',
  kind: 'checkbox',
  initial: false,
};
const MAIN_PAGE = 'Main page';
const ALL_SERVICES = 'All services';
const service = (emptyLabel, hint) => ({
  name: 'serviceId',
  label: 'Service',
  kind: 'select',
  options: 'services',
  emptyLabel,
  hint,
});

/**
 * What the admin can manage. Keys match RESOURCES in the backend's legalization module.
 * A field's options are either a list or the name of a list from the references endpoint.
 * hasEditor: items open on their own page, ServiceEditor.jsx.
 * hasPublish: items are published or drafts, and also active or inactive.
 * isParent:  a column left out when only one service is shown.
 * isContent: the item is published or a draft, instead of active or inactive.
 * isFixed:   items can be edited but not added, duplicated or archived.
 */
export const LEGALIZATION_RESOURCES = Object.freeze({
  services: {
    label: 'Services',
    singular: 'service',
    hasPublish: true,
    hasEditor: true,
    intro:
      'Customers see a service only when it is both published and active. To publish several at once, tick them first.',
    filter: { label: 'Category', options: 'categories' },
    extraFilters: [{ name: 'type', label: 'Type', options: SERVICE_TYPES }],
    columns: [
      { label: 'Name', render: (row) => row.name },
      { label: 'Category', render: (row) => row.category.name },
      { label: 'Nested under', render: (row) => row.parent?.name ?? 'Nothing' },
      { label: 'Type', render: (row) => serviceTypeName(row.type) },
      { label: 'Featured', render: (row) => (row.isFeatured ? 'Yes' : 'No') },
    ],
    fields: [
      NAME,
      {
        name: 'categoryId',
        label: 'Parent category',
        levelLabel: 'Subcategory',
        kind: 'tree',
        options: 'categories',
      },
      {
        name: 'parentId',
        label: 'Parent service',
        kind: 'select',
        options: 'services',
        emptyLabel: 'None, this is a main service',
        filterOption: (option, { id }) => option.id !== id,
        hint: 'Choose one to nest this service under it.',
      },
      { name: 'type', label: 'Service type', kind: 'select', options: SERVICE_TYPES },
      {
        name: 'slug',
        label: 'Web address',
        optional: true,
        onCopy: 'clear',
        hint: 'The last part of the page link. Leave empty to create it from the name. Changing it breaks old links.',
      },
      { name: 'summary', label: 'Short description', kind: 'textarea' },
      { name: 'description', label: 'Full description', kind: 'textarea', optional: true },

      { name: 'imagesHeading', label: 'Icon and images', kind: 'heading' },
      { name: 'icon', label: 'Service icon', kind: 'icon' },
      {
        name: 'thumbnail',
        label: 'Thumbnail',
        kind: 'image',
        hint: 'Shown when the service is featured. A wide picture works best. JPEG, PNG or WebP, up to 5 MB.',
      },
      {
        name: 'heroImage',
        label: 'Hero image',
        kind: 'image',
        hint: 'Shown at the top of the service page. JPEG, PNG or WebP, up to 5 MB.',
      },

      { name: 'availabilityHeading', label: 'Availability', kind: 'heading' },
      {
        name: 'countryIds',
        label: 'Countries',
        kind: 'checklist',
        options: 'countries',
        noneLabel: 'all active countries',
        filterOption: (option, { countryIds }) => option.isActive || countryIds.includes(option.id),
        hint: 'Where the document will be used. Activate more under Countries.',
      },
      {
        name: 'stateIds',
        label: 'States',
        kind: 'checklist',
        options: 'states',
        noneLabel: 'all active states',
        filterOption: (option, { stateIds }) => option.isActive || stateIds.includes(option.id),
        hint: 'Where the document was issued.',
      },
      {
        name: 'cityIds',
        label: 'Cities',
        kind: 'checklist',
        options: 'cities',
        noneLabel: 'all active cities',
        filterOption: (option, { cityIds }) => option.isActive || cityIds.includes(option.id),
        hint: 'Add cities under States and Cities.',
      },

      { name: 'displayHeading', label: 'Display', kind: 'heading' },
      ORDER,
      { name: 'showInNav', label: 'Show in the website menu', kind: 'checkbox' },
      {
        name: 'isFeatured',
        label: 'Featured service',
        kind: 'checkbox',
        hint: 'Shown with its picture on the home page and the main apostille page.',
      },
      {
        name: 'isPublished',
        label: 'Published',
        kind: 'checkbox',
        hint: 'When this is off, the service is a draft.',
      },
      ACTIVE,
    ],
    toValues: (row) => ({
      ...row,
      countryIds: row.countries.map(({ id }) => id),
      stateIds: row.states.map(({ id }) => id),
      cityIds: row.cities.map(({ id }) => id),
    }),
  },
  categories: {
    label: 'Service categories',
    singular: 'category',
    intro:
      'A category without a parent is a parent category. Services in an inactive category are hidden from the website.',
    filter: { label: 'Parent', options: 'categories' },
    columns: [
      { label: 'Name', render: (row) => row.name },
      { label: 'Parent category', render: (row) => row.parent?.name ?? 'None' },
      { label: 'Subcategories', render: (row) => row._count.children },
      { label: 'Services', render: (row) => row._count.services },
    ],
    fields: [
      NAME,
      {
        name: 'parentId',
        label: 'Parent category',
        kind: 'select',
        options: 'categories',
        emptyLabel: 'None, this is a parent category',
        filterOption: (option, { id }) => option.id !== id,
      },
      { name: 'description', label: 'Description', kind: 'textarea', optional: true },
      ORDER,
      ACTIVE,
    ],
  },
  prices: {
    label: 'Prices',
    singular: 'price',
    hasSearch: false,
    intro:
      'When several prices match a customer’s choices, the most specific one is used. A price for any country and any state is the general price.',
    filter: { label: 'Service', options: 'services' },
    columns: [
      { label: 'Service', render: (row) => row.service.name, isParent: true },
      { label: 'Used in', render: (row) => row.country?.name ?? 'Any' },
      { label: 'Issued in', render: (row) => row.state?.name ?? 'Any' },
      { label: 'Service fee', render: (row) => formatMoney(row.serviceFee) },
      { label: 'Government fee', render: (row) => formatMoney(row.governmentFee) },
    ],
    fields: [
      service(),
      {
        name: 'countryId',
        label: 'Country where the document will be used',
        kind: 'select',
        options: 'countries',
        emptyLabel: 'Any country',
      },
      {
        name: 'stateId',
        label: 'State that issued the document',
        kind: 'select',
        options: 'states',
        emptyLabel: 'Any state',
      },
      { name: 'serviceFee', label: 'Service fee (₹)', inputMode: 'decimal' },
      { name: 'governmentFee', label: 'Government fee (₹)', inputMode: 'decimal', initial: '0' },
      ACTIVE,
    ],
    nameOf: (row) => `the ${row.service.name} price`,
  },
  sections: {
    label: 'Page sections',
    singular: 'section',
    isContent: true,
    filter: { label: 'Page', options: 'services' },
    columns: [
      { label: 'Heading', render: (row) => row.heading },
      { label: 'Page', render: (row) => row.service?.name ?? MAIN_PAGE, isParent: true },
      { label: 'Type', render: (row) => nameIn(SECTION_TYPES, row.type) },
      { label: 'Position', render: (row) => row.sortOrder },
    ],
    fields: [
      { ...service(MAIN_PAGE), label: 'Page' },
      { name: 'type', label: 'Type', kind: 'select', options: SECTION_TYPES },
      { name: 'heading', label: 'Heading' },
      { name: 'body', label: 'Text', kind: 'textarea', optional: true },
      {
        name: 'items',
        label: 'Items',
        kind: 'items',
        showIf: ({ type }) => ['LIST', 'STEPS'].includes(type),
      },
      ORDER,
      PUBLISHED,
    ],
    nameOf: (row) => row.heading,
  },
  fields: {
    label: 'Application fields',
    singular: 'field',
    filter: { label: 'Service', options: 'services' },
    columns: [
      { label: 'Label', render: (row) => row.label },
      { label: 'Service', render: (row) => row.service?.name ?? ALL_SERVICES, isParent: true },
      {
        label: 'Type',
        render: (row) =>
          nameIn(FIELD_TYPES, row.type) + (row.optionList ? `: ${row.optionList.name}` : ''),
      },
      { label: 'Required', render: (row) => (row.isRequired ? 'Yes' : 'No') },
    ],
    fields: [
      service(ALL_SERVICES),
      { name: 'label', label: 'Label' },
      { name: 'type', label: 'Type', kind: 'select', options: FIELD_TYPES },
      {
        name: 'optionListId',
        label: 'Dropdown list',
        kind: 'select',
        options: 'optionLists',
        hint: 'Create lists under “Dropdown lists”.',
        showIf: ({ type }) => type === 'SELECT',
      },
      { name: 'helpText', label: 'Help text', optional: true },
      { name: 'isRequired', label: 'The customer must answer this', kind: 'checkbox' },
      ORDER,
      ACTIVE,
    ],
    nameOf: (row) => row.label,
  },
  'option-lists': {
    label: 'Dropdown lists',
    singular: 'dropdown list',
    columns: [
      { label: 'Name', render: (row) => row.name },
      { label: 'Options', render: (row) => row._count.options },
    ],
    fields: [NAME, ACTIVE],
  },
  options: {
    label: 'Dropdown options',
    singular: 'option',
    filter: { label: 'List', options: 'optionLists' },
    columns: [
      { label: 'Option', render: (row) => row.label },
      { label: 'List', render: (row) => row.optionList.name },
      { label: 'Position', render: (row) => row.sortOrder },
    ],
    fields: [
      { name: 'optionListId', label: 'Dropdown list', kind: 'select', options: 'optionLists' },
      { name: 'label', label: 'Option', onCopy: 'rename' },
      ORDER,
      ACTIVE,
    ],
    nameOf: (row) => row.label,
  },
  countries: {
    label: 'Countries',
    singular: 'country',
    intro: 'Customers can choose only active countries.',
    columns: [
      { label: 'Name', render: (row) => row.name },
      { label: 'Code', render: (row) => row.isoCode },
    ],
    fields: [
      NAME,
      {
        name: 'isoCode',
        label: 'Two-letter code',
        hint: 'For example IN for India.',
        onCopy: 'clear',
      },
      ORDER,
      ACTIVE,
    ],
  },
  states: {
    label: 'States',
    singular: 'state',
    filter: { label: 'Country', options: 'countries' },
    columns: [
      { label: 'Name', render: (row) => row.name },
      { label: 'Country', render: (row) => row.country.name },
    ],
    fields: [
      { name: 'countryId', label: 'Country', kind: 'select', options: 'countries' },
      NAME,
      ORDER,
      ACTIVE,
    ],
  },
  cities: {
    label: 'Cities',
    singular: 'city',
    filter: { label: 'State', options: 'states' },
    columns: [
      { label: 'Name', render: (row) => row.name },
      { label: 'State', render: (row) => row.state.name },
    ],
    fields: [
      { name: 'stateId', label: 'State', kind: 'select', options: 'states' },
      NAME,
      ORDER,
      ACTIVE,
    ],
  },
  mappings: {
    label: 'Service mapping',
    singular: 'mapping',
    hasSearch: false,
    intro:
      'Set finer rules for one country. For example, map a service to the United Arab Emirates and “Work”, and it is offered there only for that visa category. Choose the countries themselves in the service.',
    filter: { label: 'Service', options: 'services' },
    columns: [
      { label: 'Service', render: (row) => row.service.name, isParent: true },
      { label: 'Used in', render: (row) => row.country.name },
      { label: 'Visa category', render: (row) => row.visaCategory?.name ?? 'Any' },
      { label: 'Issued in', render: (row) => row.state?.name ?? 'Any' },
    ],
    fields: [
      service(),
      {
        name: 'countryId',
        label: 'Country where the document will be used',
        kind: 'select',
        options: 'countries',
      },
      {
        name: 'visaCategoryId',
        label: 'Visa category',
        kind: 'select',
        options: 'visaCategories',
        emptyLabel: 'Any visa category',
      },
      {
        name: 'stateId',
        label: 'State that issued the document',
        kind: 'select',
        options: 'states',
        emptyLabel: 'Any state',
      },
      ACTIVE,
    ],
    nameOf: (row) => `${row.service.name} for ${row.country.name}`,
  },
  'processing-times': {
    label: 'Processing times',
    singular: 'processing time',
    intro:
      'Customers choose a speed when they check the price. A time set for one country replaces the general time with the same name.',
    filter: { label: 'Service', options: 'services' },
    columns: [
      { label: 'Name', render: (row) => row.name },
      { label: 'Service', render: (row) => row.service.name, isParent: true },
      { label: 'Country', render: (row) => row.country?.name ?? 'Any' },
      { label: 'Time', render: (row) => formatDays(row.daysMin, row.daysMax) },
      { label: 'Extra fee', render: (row) => formatMoney(row.extraFee) },
    ],
    fields: [
      { ...NAME, hint: 'For example Standard or Express.' },
      service(),
      {
        name: 'countryId',
        label: 'Country',
        kind: 'select',
        options: 'countries',
        emptyLabel: 'Any country',
      },
      { name: 'daysMin', label: 'Fastest, in days', inputMode: 'numeric' },
      { name: 'daysMax', label: 'Slowest, in days', inputMode: 'numeric' },
      { name: 'extraFee', label: 'Extra fee (₹)', inputMode: 'decimal', initial: '0' },
      ORDER,
      ACTIVE,
    ],
  },
  'visa-categories': {
    label: 'Visa categories',
    singular: 'visa category',
    intro: 'Why the customer is travelling, for example work, study or family.',
    columns: [
      { label: 'Name', render: (row) => row.name },
      { label: 'Description', render: (row) => row.description },
    ],
    fields: [
      NAME,
      { name: 'description', label: 'Description', kind: 'textarea', optional: true },
      ORDER,
      ACTIVE,
    ],
  },
  translations: {
    label: 'Translation options',
    singular: 'translation option',
    columns: [
      { label: 'From', render: (row) => row.sourceLanguage },
      { label: 'To', render: (row) => row.targetLanguage },
      { label: 'Price per page', render: (row) => formatMoney(row.pricePerPage) },
    ],
    fields: [
      { name: 'sourceLanguage', label: 'From language' },
      { name: 'targetLanguage', label: 'To language', onCopy: 'clear' },
      { name: 'pricePerPage', label: 'Price per page (₹)', inputMode: 'decimal' },
      ORDER,
      ACTIVE,
    ],
    nameOf: (row) => `${row.sourceLanguage} to ${row.targetLanguage}`,
  },
  faqs: {
    label: 'FAQs',
    singular: 'question',
    isContent: true,
    filter: { label: 'Page', options: 'services' },
    columns: [
      { label: 'Question', render: (row) => row.question },
      { label: 'Page', render: (row) => row.service?.name ?? MAIN_PAGE, isParent: true },
      { label: 'Position', render: (row) => row.sortOrder },
    ],
    fields: [
      { ...service(MAIN_PAGE), label: 'Page' },
      { name: 'question', label: 'Question' },
      { name: 'answer', label: 'Answer', kind: 'textarea' },
      ORDER,
      PUBLISHED,
    ],
    nameOf: (row) => row.question,
  },
  reviews: {
    label: 'Reviews',
    singular: 'review',
    isContent: true,
    intro: 'Publish only real reviews from your customers, with their permission.',
    filter: { label: 'Page', options: 'services' },
    columns: [
      { label: 'Customer', render: (row) => row.customerName },
      { label: 'Rating', render: (row) => `${row.rating} out of 5` },
      { label: 'Page', render: (row) => row.service?.name ?? MAIN_PAGE, isParent: true },
    ],
    fields: [
      { ...service(MAIN_PAGE), label: 'Page' },
      { name: 'customerName', label: 'Customer name' },
      { name: 'rating', label: 'Rating', kind: 'select', options: RATINGS },
      { name: 'text', label: 'Review', kind: 'textarea' },
      ORDER,
      PUBLISHED,
    ],
    nameOf: (row) => `the review by ${row.customerName}`,
  },
  notifications: {
    label: 'Notification settings',
    singular: 'email',
    isFixed: true,
    columns: [
      { label: 'Sent when', render: (row) => nameIn(EVENTS, row.event) },
      { label: 'Subject', render: (row) => row.subject },
    ],
    fields: [
      {
        name: 'recipient',
        label: 'Your team’s email address',
        inputType: 'email',
        showIf: ({ event }) => event === 'ENQUIRY_TEAM',
      },
      { name: 'subject', label: 'Subject' },
      {
        name: 'body',
        label: 'Message',
        kind: 'textarea',
        hint: 'Words in double curly brackets are filled in for each email. Enquiries: {{name}}, {{email}}, {{phone}}, {{service}}, {{message}}. Applications: {{name}}, {{reference}}, {{service}}, {{status}}, {{note}}.',
      },
      ACTIVE,
    ],
    nameOf: (row) => nameIn(EVENTS, row.event),
  },
  seo: {
    label: 'SEO',
    singular: 'SEO entry',
    isContent: true,
    intro:
      'The title and description that search engines show. Without an entry, a service page uses the service’s name and short description.',
    filter: { label: 'Page', options: 'services' },
    columns: [
      { label: 'Page', render: (row) => row.service?.name ?? MAIN_PAGE, isParent: true },
      { label: 'Title', render: (row) => row.title },
      { label: 'In search results', render: (row) => (row.isIndexed ? 'Allowed' : 'Blocked') },
    ],
    fields: [
      { ...service(MAIN_PAGE), label: 'Page' },
      { name: 'title', label: 'Title', hint: 'Best under 60 characters.' },
      {
        name: 'description',
        label: 'Description',
        kind: 'textarea',
        hint: 'Best under 160 characters.',
      },
      {
        name: 'isIndexed',
        label: 'Allow search engines to list this page',
        kind: 'checkbox',
        initial: true,
      },
      PUBLISHED,
    ],
    nameOf: (row) => `SEO for ${row.service?.name ?? MAIN_PAGE}`,
  },
});
