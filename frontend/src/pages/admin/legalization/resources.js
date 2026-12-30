import { createElement } from 'react';
import { CountryFlag } from '../../../components/legalization/CountryFlag.jsx';
import { SERVICE_TYPES, serviceTypeName } from '../../../constants/serviceTypes.js';
import {
  CHARGE_PER,
  CHARGE_TYPES,
  CURRENCIES,
  DISCOUNT_BASES,
  DISCOUNT_KINDS,
  PER_PAGE,
  PRICE_MODES,
} from '../../../constants/pricing.js';
import { formatDays } from '../../../utils/dates.js';
import { formatMoney } from '../../../utils/money.js';
import { combinationPath, issuedIn } from '../../../utils/places.js';
import {
  chargeText,
  datesText,
  discountText,
  feeText,
  priceSummary,
  quantityText,
  scopeText,
  taxText,
} from '../../../utils/pricing.js';

// Values match the enums in backend/prisma/schema.prisma.
const SECTION_TYPES = [
  { id: 'INTRO', name: 'Page title and introduction' },
  { id: 'TEXT', name: 'Text' },
  { id: 'LIST', name: 'List' },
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
  { id: 'APPLICATION_TEAM', name: 'Application sent on the website, to your team' },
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
// For lists with hasOrder.
const POSITION = {
  ...ORDER,
  initial: '',
  optional: true,
  onCopy: 'clear',
  hint: 'Lower numbers come first. Leave empty to add it last. You can also use “Change order” above the list.',
};
const ACTIVE = { name: 'isActive', label: 'Active', kind: 'checkbox', initial: true };
/** How a record appears in the website menus. Also in Navigation Management. */
const inMenus = (hint) => [
  { name: 'showInNav', label: 'Show in the website menus', kind: 'checkbox', initial: true, hint },
  {
    name: 'navLabel',
    label: 'Menu label',
    optional: true,
    hint: 'A shorter text for the menus. Without it, the name is used.',
    onCopy: 'clear',
  },
];
const PUBLISHED = {
  name: 'isActive',
  label: 'Publish on the website',
  kind: 'checkbox',
  initial: false,
};
const MAIN_PAGE = 'Main page';
const ALL_SERVICES = 'All services';
const IMAGE_HINT = 'JPEG, PNG or WebP, up to 5 MB.';
const service = (emptyLabel, hint) => ({
  name: 'serviceId',
  label: 'Service',
  kind: 'select',
  options: 'services',
  emptyLabel,
  hint,
});

/** Inactive places are offered only where they were chosen before. */
const isUsable = ({ id, isActive }, chosen) => isActive || id === chosen;

const DESTINATION = {
  name: 'countryId',
  label: 'Destination country',
  kind: 'select',
  options: 'countries',
  filterOption: (country, { countryId }) => isUsable(country, countryId),
  hint: 'Where the document will be used.',
};
const ORIGIN = [
  {
    name: 'originCountryId',
    label: 'Issuing country',
    kind: 'select',
    options: 'countries',
    emptyLabel: 'Any country',
    filterOption: (country, { originCountryId }) => isUsable(country, originCountryId),
    hint: 'Where the document was issued.',
  },
  {
    name: 'stateId',
    label: 'Issuing state',
    kind: 'select',
    options: 'states',
    emptyLabel: 'Any state',
    filterOption: (state, { originCountryId, stateId }) =>
      state.countryId === originCountryId && isUsable(state, stateId),
    showIf: ({ originCountryId }) => Boolean(originCountryId),
  },
];
/** For everything that can be limited to a place. Only the main page has no service. */
const PLACE_FIELDS = [{ ...DESTINATION, emptyLabel: 'Any destination' }, ...ORIGIN].map((field) => ({
  ...field,
  showIf: (values) => Boolean(values.serviceId) && (!field.showIf || field.showIf(values)),
}));
const PLACE_COLUMNS = [
  { label: 'Used in', render: (row) => row.country?.name ?? 'Any', isPlace: true },
  { label: 'Issued in', render: (row) => issuedIn(row) || 'Any', isPlace: true },
];
const PLACE_FILTERS = [
  { name: 'countryId', label: 'Used in', options: 'countries', noneLabel: 'Any destination' },
  { name: 'stateId', label: 'Issued in', options: 'states', noneLabel: 'Any state' },
];
const CURRENCY = {
  name: 'currency',
  label: 'Currency',
  kind: 'select',
  options: CURRENCIES,
  initial: 'INR',
};
const FEE_FIELDS = [
  {
    name: 'extraFee',
    label: 'Extra charge',
    inputMode: 'decimal',
    initial: '0',
    hint: 'Added to the price when a customer chooses this. Leave 0 for no charge.',
  },
  {
    name: 'extraFeePer',
    label: 'Charged',
    kind: 'select',
    options: CHARGE_PER,
    initial: 'APPLICATION',
  },
  CURRENCY,
];
const FEE_COLUMN = { label: 'Extra charge', render: (row) => feeText(row) || 'None' };
const VALUE = {
  name: 'value',
  label: 'Internal value',
  optional: true,
  onCopy: 'clear',
  hint: 'Saved with each application, for reports and other systems. Customers do not see it. Leave empty to create it from the name.',
};
const DESCRIPTION = {
  name: 'description',
  label: 'Description',
  kind: 'textarea',
  optional: true,
  hint: 'Shown to customers when they choose this option.',
};
const limit = (name, label, options, noneLabel, hint) => ({
  name,
  label,
  kind: 'checklist',
  options,
  noneLabel,
  hint,
  filterOption: (option, values) => option.isActive !== false || values[name].includes(option.id),
});
/** Where an option is offered. */
const LIMIT_FIELDS = [
  { name: 'limitsHeading', label: 'Where this is offered', kind: 'heading' },
  limit('serviceIds', 'Services', 'services', 'all services'),
  limit(
    'countryIds',
    'Destination countries',
    'countries',
    'all countries',
    'When you tick some, customers see this only after they chose one of them.',
  ),
  limit('stateIds', 'Issuing states', 'states', 'all states'),
];
const DISPLAY = [{ name: 'displayHeading', label: 'Display', kind: 'heading' }, POSITION, ACTIVE];
const idsOf = (items) => items.map(({ id }) => id);
const withLimits = ({ services, countries, states, ...row }) => ({
  ...row,
  serviceIds: idsOf(services),
  countryIds: idsOf(countries),
  stateIds: idsOf(states),
});
const shortList = (items, plural) =>
  items.length > 2 ? `${items.length} ${plural}` : items.map(({ name }) => name).join(', ');
const LIMIT_COLUMN = {
  label: 'Offered for',
  render: ({ services, countries, states }) =>
    [
      shortList(services, 'services'),
      shortList(countries, 'countries'),
      shortList(states, 'states'),
    ]
      .filter(Boolean)
      .join('; ') || 'Everything',
};
const isFixedPrice = ({ mode }) => mode === 'FIXED';
const DECIMAL = { inputMode: 'decimal' };
const NEW_CHARGE = { type: 'SERVICE', name: '', amount: '', per: 'DOCUMENT', isTaxable: true };

/** The amounts of a pricing rule. */
const CHARGE_FIELDS = [
  { ...CURRENCY, showIf: isFixedPrice },
  {
    name: 'charges',
    label: 'Charges',
    kind: 'rows',
    rowName: 'Charge',
    newRow: NEW_CHARGE,
    initial: [NEW_CHARGE],
    showIf: isFixedPrice,
    toText: chargeText,
    hint: 'Add as many as you need. A translation fee is charged only when the customer wants a translation. A processing or translation fee here replaces the standard charge of that option.',
    columns: [
      { name: 'type', label: 'Type', kind: 'select', options: CHARGE_TYPES },
      { name: 'amount', label: 'Amount', placeholder: '1500', ...DECIMAL },
      { name: 'per', label: 'Charged', kind: 'select', options: [...CHARGE_PER, PER_PAGE] },
      { name: 'name', label: 'Name for customers', placeholder: 'Same as the type' },
      { name: 'isTaxable', label: 'Add tax to this charge', kind: 'checkbox' },
    ],
  },
  {
    name: 'discounts',
    label: 'Discounts',
    kind: 'rows',
    rowName: 'Discount',
    newRow: { name: '', kind: 'PERCENT', value: '', appliesTo: 'SERVICE', quantityMin: '1' },
    showIf: isFixedPrice,
    toText: discountText,
    columns: [
      { name: 'name', label: 'Name for customers', placeholder: 'Bulk discount' },
      { name: 'quantityMin', label: 'From how many documents', inputMode: 'numeric' },
      { name: 'kind', label: 'Kind', kind: 'select', options: DISCOUNT_KINDS },
      { name: 'value', label: 'Percentage or amount', ...DECIMAL },
      { name: 'appliesTo', label: 'Taken off', kind: 'select', options: DISCOUNT_BASES, isWide: true },
    ],
  },
  {
    name: 'taxes',
    label: 'Taxes',
    kind: 'rows',
    rowName: 'Tax',
    newRow: { name: 'GST', rate: '' },
    showIf: isFixedPrice,
    toText: taxText,
    hint: 'Added after discounts, only to charges that are marked for tax.',
    columns: [
      { name: 'name', label: 'Name for customers' },
      { name: 'rate', label: 'Percentage', placeholder: '18', ...DECIMAL },
    ],
  },
];
const SLUG = {
  name: 'slug',
  label: 'Web address',
  optional: true,
  onCopy: 'clear',
  hint: 'The last part of the page link. Leave empty to create it from the name. Changing it breaks old links.',
};
const placeDetails = (kind) => [
  { name: 'contentHeading', label: 'Page content', kind: 'heading' },
  { name: 'description', label: 'Description', kind: 'textarea', optional: true },
  { name: 'image', label: `${kind} image`, kind: 'image', hint: IMAGE_HINT },
  { name: 'seoHeading', label: 'Search engines', kind: 'heading' },
  { name: 'seoTitle', label: 'SEO title', optional: true, hint: 'Best under 60 characters.' },
  {
    name: 'seoDescription',
    label: 'SEO description',
    kind: 'textarea',
    optional: true,
    hint: 'Best under 160 characters.',
  },
  { name: 'displayHeading', label: 'Display', kind: 'heading' },
  ORDER,
  ACTIVE,
];
const language = (name, label) => ({
  name,
  label,
  kind: 'select',
  options: 'languages',
  filterOption: (option, values) => isUsable(option, values[name]),
});
/** For content that also fills pages without any of their own. */
const SHARED_PAGE = {
  ...service(MAIN_PAGE),
  label: 'Page',
  hint: `Those of the ${MAIN_PAGE.toLowerCase()} are also shown for places and for services that have none.`,
};
const sectionFields = (types) => [
  { ...service(MAIN_PAGE), label: 'Page' },
  ...PLACE_FIELDS,
  ...types,
  { name: 'heading', label: 'Heading' },
  { name: 'body', label: 'Text', kind: 'textarea', optional: true },
];

/**
 * What the admin can manage. Keys match RESOURCES in the backend's legalization module.
 * A field's options are either a list or the name of a list from the references endpoint.
 * hasEditor: items open on their own page, ServiceEditor.jsx.
 * hasPublish: items are published or drafts, and also active or inactive.
 * isParent:  a column left out when only one service is shown.
 * isPlace:   a column left out when only one place is shown.
 * hasContentPage: items open the content of their combination, CombinationEditor.jsx.
 * pageTarget: what the page editor opens for an item (utils/pageTarget.js).
 * isContent: the item is published or a draft, instead of active or inactive.
 * hasOrder:  a dialog puts all items of the list in order.
 * canRemove(row): whether an item can be archived. By default all can.
 * isFixed:   items can be edited but not added, duplicated or archived.
 */
export const LEGALIZATION_RESOURCES = Object.freeze({
  services: {
    label: 'Services',
    singular: 'service',
    hasPublish: true,
    hasEditor: true,
    pageTarget: ({ id }) => ({ kind: 'SERVICE', serviceId: id }),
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
      SLUG,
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
        label: 'Destination countries',
        kind: 'checklist',
        options: 'countries',
        noneLabel: 'all active countries',
        filterOption: (option, { countryIds }) => option.isActive || countryIds.includes(option.id),
        hint: 'Where the document will be used. Activate more under Countries.',
      },
      {
        name: 'originCountryIds',
        label: 'Issuing countries',
        kind: 'checklist',
        options: 'countries',
        noneLabel: 'all active countries',
        filterOption: (option, { originCountryIds }) =>
          option.isActive || originCountryIds.includes(option.id),
        hint: 'Where the document was issued.',
      },
      {
        name: 'stateIds',
        label: 'Issuing states',
        kind: 'checklist',
        options: 'states',
        noneLabel: 'all active states',
        filterOption: (option, { stateIds }) => option.isActive || stateIds.includes(option.id),
        hint: 'Where the document was issued.',
      },
      {
        name: 'cityIds',
        label: 'Issuing cities',
        kind: 'checklist',
        options: 'cities',
        noneLabel: 'all active cities',
        filterOption: (option, { cityIds }) => option.isActive || cityIds.includes(option.id),
        hint: 'Add cities under States and Cities.',
      },

      { name: 'displayHeading', label: 'Display', kind: 'heading' },
      ORDER,
      ...inMenus('Appears there as soon as the service is published.'),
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
      originCountryIds: row.originCountries.map(({ id }) => id),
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
      { name: 'icon', label: 'Icon', kind: 'icon' },
      ORDER,
      ...inMenus('When this is off, its subcategories are not in the menus either.'),
      ACTIVE,
    ],
  },
  prices: {
    label: 'Pricing rules',
    singular: 'pricing rule',
    hasPublish: true,
    extraFilters: PLACE_FILTERS,
    intro:
      'Customers get the most specific rule that fits: first by destination, then issuing state, issuing country and processing option. A rule for any place and any option is the standard price. Without a rule, customers can request a custom quote. Test drafts in the simulator before you publish them.',
    filter: { label: 'Service', options: 'services' },
    columns: [
      { label: 'Rule', render: (row) => row.name ?? row.service.name },
      { label: 'Service', render: (row) => row.service.name, isParent: true },
      {
        label: 'Applies to',
        render: (row) =>
          scopeText({
            destination: row.country?.name,
            originCountry: row.originCountry?.name,
            state: row.state?.name,
            processingOption: row.processingOption?.name,
          }),
      },
      {
        label: 'Documents and days',
        render: (row) =>
          [quantityText(row), datesText(row)].map((text) =>
            createElement('span', { key: text, className: 'block' }, text),
          ),
      },
      { label: 'Before tax', render: priceSummary },
    ],
    fields: [
      {
        name: 'name',
        label: 'Rule name',
        optional: true,
        hint: 'Only you see this.',
      },
      service(),
      ...PLACE_FIELDS,
      {
        name: 'processingOptionId',
        label: 'Processing option',
        kind: 'select',
        options: 'processingOptions',
        emptyLabel: 'Any option',
        filterOption: (option, { processingOptionId }) => isUsable(option, processingOptionId),
      },
      { name: 'quantityHeading', label: 'When it is used', kind: 'heading' },
      {
        name: 'quantityMin',
        label: 'Smallest number of documents',
        inputMode: 'numeric',
        initial: 1,
      },
      {
        name: 'quantityMax',
        label: 'Largest number of documents',
        inputMode: 'numeric',
        optional: true,
        hint: 'Leave empty for no limit.',
      },
      { name: 'startsOn', label: 'First day', inputType: 'date', optional: true },
      { name: 'endsOn', label: 'Last day', inputType: 'date', optional: true },
      { name: 'priceHeading', label: 'Price', kind: 'heading' },
      {
        name: 'mode',
        label: 'Kind of price',
        kind: 'select',
        options: PRICE_MODES,
        initial: 'FIXED',
        hint: 'With Request Custom Quote, customers see no price and send you their choices.',
      },
      ...CHARGE_FIELDS,
      { name: 'statusHeading', label: 'Status', kind: 'heading' },
      {
        name: 'isPublished',
        label: 'Published',
        kind: 'checkbox',
        hint: 'When this is off, the rule is a draft that only the simulator uses.',
      },
      ACTIVE,
    ],
    copyNote:
      'The copy starts as an inactive draft. Tick Active to test it in the simulator.',
    nameOf: (row) => row.name ?? `the ${row.service.name} rule`,
  },
  sections: {
    label: 'Detailed content',
    singular: 'section',
    isContent: true,
    filter: { label: 'Page', options: 'services' },
    extraFilters: PLACE_FILTERS,
    columns: [
      { label: 'Heading', render: (row) => row.heading },
      { label: 'Page', render: (row) => row.service?.name ?? MAIN_PAGE, isParent: true },
      ...PLACE_COLUMNS,
      { label: 'Type', render: (row) => nameIn(SECTION_TYPES, row.type) },
      { label: 'Position', render: (row) => row.sortOrder },
    ],
    fields: [
      ...sectionFields([{ name: 'type', label: 'Type', kind: 'select', options: SECTION_TYPES }]),
      { name: 'items', label: 'Items', kind: 'items', showIf: ({ type }) => type === 'LIST' },
      ORDER,
      PUBLISHED,
    ],
    nameOf: (row) => row.heading,
  },
  steps: {
    label: 'Process steps',
    singular: 'group of steps',
    isContent: true,
    filter: { label: 'Page', options: 'services' },
    extraFilters: PLACE_FILTERS,
    columns: [
      { label: 'Heading', render: (row) => row.heading },
      { label: 'Page', render: (row) => row.service?.name ?? MAIN_PAGE, isParent: true },
      ...PLACE_COLUMNS,
      { label: 'Steps', render: (row) => row.items.length },
    ],
    fields: [
      ...sectionFields([]),
      { name: 'items', label: 'Steps', kind: 'items' },
      ORDER,
      PUBLISHED,
    ],
    nameOf: (row) => row.heading,
  },
  heroes: {
    label: 'Hero content',
    singular: 'hero',
    isContent: true,
    intro:
      'The top of a service page comes from the service itself. Add a hero to change it for a destination or an issuing place. Parts you leave empty keep the wider text.',
    filter: { label: 'Service', options: 'services' },
    extraFilters: PLACE_FILTERS,
    columns: [
      { label: 'Title', render: (row) => row.title ?? 'Not changed' },
      { label: 'Service', render: (row) => row.service.name, isParent: true },
      ...PLACE_COLUMNS,
    ],
    fields: [
      service(),
      ...PLACE_FIELDS,
      { name: 'title', label: 'Title', optional: true },
      { name: 'summary', label: 'Short description', kind: 'textarea', optional: true },
      { name: 'description', label: 'Full description', kind: 'textarea', optional: true },
      { name: 'image', label: 'Hero image', kind: 'image', hint: IMAGE_HINT },
      PUBLISHED,
    ],
    nameOf: (row) => `the hero of ${row.service.name}`,
  },
  documents: {
    label: 'Required documents',
    singular: 'document',
    intro: 'What the customer must send. Shown on the service page.',
    filter: { label: 'Service', options: 'services' },
    extraFilters: PLACE_FILTERS,
    columns: [
      { label: 'Name', render: (row) => row.name },
      { label: 'Service', render: (row) => row.service.name, isParent: true },
      ...PLACE_COLUMNS,
      { label: 'Required', render: (row) => (row.isRequired ? 'Yes' : 'No') },
    ],
    fields: [
      service(),
      ...PLACE_FIELDS,
      { ...NAME, onCopy: undefined },
      { name: 'description', label: 'Description', kind: 'textarea', optional: true },
      { name: 'isRequired', label: 'Always required', kind: 'checkbox', initial: true },
      ORDER,
      ACTIVE,
    ],
  },
  fields: {
    label: 'Application fields',
    singular: 'field',
    intro:
      'Questions of the quote calculator, and of the application form of services that have no form of their own under “Forms”.',
    filter: { label: 'Service', options: 'services' },
    extraFilters: PLACE_FILTERS,
    columns: [
      { label: 'Label', render: (row) => row.label },
      { label: 'Service', render: (row) => row.service?.name ?? ALL_SERVICES, isParent: true },
      ...PLACE_COLUMNS,
      {
        label: 'Type',
        render: (row) =>
          nameIn(FIELD_TYPES, row.type) + (row.optionList ? `: ${row.optionList.name}` : ''),
      },
      { label: 'Required', render: (row) => (row.isRequired ? 'Yes' : 'No') },
      { label: 'In calculator', render: (row) => (row.isInCalculator ? 'Yes' : 'No') },
    ],
    fields: [
      service(ALL_SERVICES),
      ...PLACE_FIELDS,
      { name: 'label', label: 'Label' },
      { name: 'type', label: 'Type', kind: 'select', options: FIELD_TYPES },
      {
        name: 'optionListId',
        label: 'Option group',
        kind: 'select',
        options: 'optionLists',
        filterOption: ({ id, archivedAt }, { optionListId }) => !archivedAt || id === optionListId,
        hint: 'Add groups and their options under “Dropdowns and Master Data”.',
        showIf: ({ type }) => type === 'SELECT',
      },
      { name: 'helpText', label: 'Help text', optional: true },
      { name: 'isRequired', label: 'The customer must answer this', kind: 'checkbox' },
      {
        name: 'isInCalculator',
        label: 'Also ask this in the quote calculator',
        kind: 'checkbox',
        hint: 'The answer is filled in on the application form.',
        showIf: ({ type }) => type !== 'FILE',
      },
      ORDER,
      ACTIVE,
    ],
    nameOf: (row) => row.label,
  },
  'option-lists': {
    label: 'Groups',
    singular: 'group',
    hasOrder: true,
    canRemove: ({ key }) => !key,
    intro:
      'Each group fills a dropdown. Add its options under “Options”, then use it in a dropdown field of the Application Form Builder. The website needs the standard groups, so they can be renamed or deactivated but not archived. An inactive group is not asked.',
    columns: [
      { label: 'Name', render: (row) => row.name },
      { label: 'Description', render: (row) => row.description },
      { label: 'Kind', render: (row) => (row.key ? 'Standard' : 'Your own') },
      { label: 'Options', render: (row) => row._count.options },
    ],
    fields: [
      NAME,
      {
        name: 'description',
        label: 'Description',
        kind: 'textarea',
        optional: true,
        hint: 'Only you see this.',
      },
      POSITION,
      ACTIVE,
    ],
  },
  options: {
    label: 'Options',
    singular: 'option',
    hasOrder: true,
    filter: { label: 'Group', options: 'optionLists' },
    columns: [
      { label: 'Option', render: (row) => row.label },
      { label: 'Group', render: (row) => row.optionList.name, isParent: true },
      { label: 'Internal value', render: (row) => row.value },
      LIMIT_COLUMN,
      {
        label: 'Depends on',
        render: (row) => row.dependsOn.map(({ label }) => label).join(', ') || 'Nothing',
      },
      FEE_COLUMN,
    ],
    fields: [
      { name: 'optionListId', label: 'Group', kind: 'select', options: 'optionLists' },
      { name: 'label', label: 'Option', onCopy: 'rename' },
      VALUE,
      DESCRIPTION,
      ...LIMIT_FIELDS,
      {
        name: 'dependsOnIds',
        label: 'Depends on',
        kind: 'checklist',
        options: 'options',
        noneLabel: 'any other answers',
        filterOption: (option, { optionListId, dependsOnIds }) =>
          option.optionListId !== optionListId &&
          (option.isActive || dependsOnIds.includes(option.id)),
        hint: 'When you tick some, customers see this only after they chose one of them in another dropdown.',
      },
      { name: 'feeHeading', label: 'Extra charge', kind: 'heading' },
      ...FEE_FIELDS,
      ...DISPLAY,
    ],
    toValues: (row) => ({ ...withLimits(row), dependsOnIds: idsOf(row.dependsOn) }),
    nameOf: (row) => row.label,
  },
  countries: {
    label: 'Countries',
    singular: 'country',
    pageTarget: ({ id }) => ({ kind: 'COUNTRY', countryId: id }),
    intro:
      'Customers can choose only active countries, both as the destination and as the issuing country. The page content describes the country as a destination.',
    columns: [
      { label: 'Name', render: (row) => row.name },
      { label: 'Code', render: (row) => row.isoCode },
      { label: 'Flag', render: (row) => createElement(CountryFlag, { country: row }) },
      { label: 'Accepts', render: (row) => serviceTypeName(row.legalizationType) ?? 'Not set' },
      { label: 'Position', render: (row) => row.sortOrder },
    ],
    fields: [
      NAME,
      {
        name: 'isoCode',
        label: 'Two-letter code',
        hint: 'For example IN for India.',
        onCopy: 'clear',
      },
      SLUG,
      {
        name: 'flag',
        label: 'Flag',
        kind: 'image',
        hint: 'Without a picture, the flag character of the country code is shown.',
      },
      { name: 'destinationHeading', label: 'As a destination', kind: 'heading' },
      {
        name: 'legalizationType',
        label: 'Applicable legalization type',
        kind: 'select',
        options: SERVICE_TYPES,
        emptyLabel: 'Not set',
      },
      {
        name: 'requirements',
        label: 'Destination requirements',
        kind: 'textarea',
        optional: true,
        hint: 'What this country asks for. Shown on its page and on every service page for it.',
      },
      ...placeDetails('Country'),
      ...inMenus('As a destination.'),
    ],
  },
  states: {
    label: 'States',
    singular: 'state',
    pageTarget: ({ id }) => ({ kind: 'STATE', stateId: id }),
    filter: { label: 'Country', options: 'countries' },
    columns: [
      { label: 'Name', render: (row) => row.name },
      { label: 'Country', render: (row) => row.country.name },
    ],
    fields: [
      { name: 'countryId', label: 'Country', kind: 'select', options: 'countries' },
      NAME,
      SLUG,
      ...placeDetails('State'),
      ...inMenus('As the state that issued the document.'),
    ],
  },
  cities: {
    label: 'Cities',
    singular: 'city',
    pageTarget: ({ id }) => ({ kind: 'CITY', cityId: id }),
    filter: { label: 'State', options: 'states' },
    columns: [
      { label: 'Name', render: (row) => row.name },
      { label: 'State', render: (row) => row.state.name },
    ],
    fields: [
      { name: 'stateId', label: 'State', kind: 'select', options: 'states' },
      NAME,
      SLUG,
      ...placeDetails('City'),
    ],
  },
  mappings: {
    label: 'Service mapping',
    singular: 'combination',
    hasPublish: true,
    hasContentPage: true,
    hasBulkAdd: true,
    intro:
      'A combination is a service, the destination where the document will be used, and the place that issued it. As soon as a service has combinations, customers get it only for those that are published and active. A service without any is offered wherever its own lists allow.',
    filter: { label: 'Service', options: 'services' },
    extraFilters: [
      { name: 'countryId', label: 'Used in', options: 'countries' },
      { name: 'stateId', label: 'Issued in', options: 'states', noneLabel: 'Any state' },
    ],
    columns: [
      { label: 'Service', render: (row) => row.service.name, isParent: true },
      {
        label: 'Used in',
        render: ({ country, visaCategory }) =>
          visaCategory ? `${country.name}, ${visaCategory.name} only` : country.name,
      },
      { label: 'Issued in', render: (row) => issuedIn(row) || 'Any' },
      {
        label: 'On the website',
        // The status beside it already shows a draft or an inactive combination.
        render: ({ isPublished, isActive, hiddenBecause }) =>
          isPublished && isActive ? (hiddenBecause ?? 'Yes') : 'No',
      },
    ],
    fields: [
      service(),
      DESTINATION,
      ...ORIGIN,
      {
        name: 'cityId',
        label: 'Issuing city',
        kind: 'select',
        options: 'cities',
        emptyLabel: 'Any city',
        filterOption: (city, { stateId, cityId }) =>
          city.stateId === stateId && isUsable(city, cityId),
        showIf: ({ stateId }) => Boolean(stateId),
      },
      {
        name: 'visaCategoryId',
        label: 'Visa category',
        kind: 'select',
        options: 'visaCategories',
        emptyLabel: 'Any visa category',
      },
      { name: 'isPublished', label: 'Published', kind: 'checkbox' },
      ACTIVE,
    ],
    copyNote:
      'Change the service or a place. Prices, texts and other content made for exactly this combination are copied too.',
    nameOf: (row) =>
      [`${row.service.name} for ${row.country.name}`, issuedIn(row) && `issued in ${issuedIn(row)}`]
        .filter(Boolean)
        .join(', '),
    pathOf: (row) => `${row.service.slug}/${combinationPath(row)}`,
  },
  'processing-options': {
    label: 'Processing types',
    singular: 'processing type',
    hasOrder: true,
    intro:
      'The speeds customers can choose from, such as Normal, Express, Urgent and Super Express. Each has a standard time and extra charge. Change them for one service or place under “Changes by service”.',
    columns: [
      { label: 'Name', render: (row) => row.name },
      { label: 'Time', render: (row) => formatDays(row.daysMin, row.daysMax) },
      FEE_COLUMN,
      {
        label: 'Offered for',
        render: (row) =>
          row.isForAllServices ? LIMIT_COLUMN.render(row) : 'Only where added under “Changes by service”',
      },
    ],
    fields: [
      { ...NAME, hint: 'For example Normal, Express, Urgent or Super Express.' },
      VALUE,
      DESCRIPTION,
      { name: 'daysMin', label: 'Fastest, in days', inputMode: 'numeric' },
      { name: 'daysMax', label: 'Slowest, in days', inputMode: 'numeric' },
      {
        ...FEE_FIELDS[0],
        hint: 'Added to the price, unless the pricing rule has its own processing fee.',
      },
      ...FEE_FIELDS.slice(1),
      ...LIMIT_FIELDS,
      {
        name: 'isForAllServices',
        label: 'Offer this without adding it to each service',
        kind: 'checkbox',
        initial: true,
        hint: 'When this is off, only services that add it under “Changes by service” offer it.',
      },
      ...DISPLAY,
    ],
    toValues: withLimits,
  },
  'processing-times': {
    label: 'Changes by service',
    singular: 'change',
    extraFilters: PLACE_FILTERS,
    hasSearch: false,
    intro:
      'Changes the time, extra charge or availability of a processing option for one service or place. The most specific change is used.',
    filter: { label: 'Service', options: 'services' },
    columns: [
      { label: 'Option', render: (row) => row.processingOption.name },
      { label: 'Service', render: (row) => row.service.name, isParent: true },
      ...PLACE_COLUMNS,
      { label: 'Offered', render: (row) => (row.isAvailable ? 'Yes' : 'No') },
      {
        label: 'Time',
        render: (row) =>
          row.daysMin === null ? 'Standard' : formatDays(row.daysMin, row.daysMax),
      },
      {
        label: 'Extra charge',
        render: (row) =>
          row.extraFee === null
            ? 'Standard'
            : formatMoney(row.extraFee, row.processingOption.currency),
      },
    ],
    fields: [
      {
        name: 'processingOptionId',
        label: 'Processing option',
        kind: 'select',
        options: 'processingOptions',
        filterOption: (option, { processingOptionId }) => isUsable(option, processingOptionId),
      },
      service(),
      ...PLACE_FIELDS,
      {
        name: 'isAvailable',
        label: 'Offer this option here',
        kind: 'checkbox',
        initial: true,
      },
      ...[
        ['daysMin', 'Fastest, in days', 'numeric'],
        ['daysMax', 'Slowest, in days', 'numeric'],
        ['extraFee', 'Extra charge', 'decimal'],
      ].map(([name, label, inputMode]) => ({
        name,
        label,
        inputMode,
        optional: true,
        hint: 'Leave empty to keep the standard of the option.',
        showIf: ({ isAvailable }) => isAvailable,
      })),
      ACTIVE,
    ],
    nameOf: (row) => `${row.processingOption.name} for ${row.service.name}`,
  },
  'visa-categories': {
    label: 'Visa categories',
    singular: 'visa category',
    hasOrder: true,
    intro: 'Why the customer is travelling, for example work, study or family.',
    columns: [
      { label: 'Name', render: (row) => row.name },
      { label: 'Internal value', render: (row) => row.value },
      LIMIT_COLUMN,
      FEE_COLUMN,
    ],
    fields: [
      NAME,
      VALUE,
      DESCRIPTION,
      ...LIMIT_FIELDS,
      { name: 'feeHeading', label: 'Extra charge', kind: 'heading' },
      ...FEE_FIELDS,
      ...DISPLAY,
    ],
    toValues: withLimits,
  },
  translations: {
    label: 'Translation options',
    singular: 'translation option',
    hasOrder: true,
    intro:
      'The translations customers can order. Add languages to the group of translation languages first.',
    columns: [
      { label: 'From', render: (row) => row.sourceLanguage.label },
      { label: 'To', render: (row) => row.targetLanguage.label },
      LIMIT_COLUMN,
      { label: 'Price per page', render: (row) => formatMoney(row.pricePerPage, row.currency) },
    ],
    fields: [
      language('sourceLanguageId', 'From language'),
      { ...language('targetLanguageId', 'To language'), onCopy: 'clear' },
      VALUE,
      DESCRIPTION,
      {
        name: 'pricePerPage',
        label: 'Price per page',
        inputMode: 'decimal',
        hint: 'Used unless the pricing rule has its own translation fee.',
      },
      CURRENCY,
      ...LIMIT_FIELDS,
      ...DISPLAY,
    ],
    toValues: withLimits,
    nameOf: (row) => `${row.sourceLanguage.label} to ${row.targetLanguage.label}`,
  },
  faqs: {
    label: 'FAQs',
    singular: 'question',
    isContent: true,
    filter: { label: 'Page', options: 'services' },
    extraFilters: PLACE_FILTERS,
    columns: [
      { label: 'Question', render: (row) => row.question },
      { label: 'Page', render: (row) => row.service?.name ?? MAIN_PAGE, isParent: true },
      ...PLACE_COLUMNS,
      { label: 'Position', render: (row) => row.sortOrder },
    ],
    fields: [
      SHARED_PAGE,
      ...PLACE_FIELDS,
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
    extraFilters: PLACE_FILTERS,
    columns: [
      { label: 'Customer', render: (row) => row.customerName },
      { label: 'Rating', render: (row) => `${row.rating} out of 5` },
      { label: 'Page', render: (row) => row.service?.name ?? MAIN_PAGE, isParent: true },
      ...PLACE_COLUMNS,
    ],
    fields: [
      SHARED_PAGE,
      ...PLACE_FIELDS,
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
        showIf: ({ event }) => ['ENQUIRY_TEAM', 'APPLICATION_TEAM'].includes(event),
      },
      { name: 'subject', label: 'Subject' },
      {
        name: 'body',
        label: 'Message',
        kind: 'textarea',
        hint: 'Words in double curly brackets are filled in for each email. Enquiries: {{name}}, {{email}}, {{phone}}, {{service}}, {{documents}}, {{message}}, and for quotes also {{reference}} and {{price}}. Applications: {{name}}, {{reference}}, {{service}}, {{documents}}, {{price}}, {{status}}, {{note}}.',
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
    extraFilters: PLACE_FILTERS,
    columns: [
      { label: 'Page', render: (row) => row.service?.name ?? MAIN_PAGE, isParent: true },
      ...PLACE_COLUMNS,
      { label: 'Title', render: (row) => row.title },
      { label: 'In search results', render: (row) => (row.isIndexed ? 'Allowed' : 'Blocked') },
    ],
    fields: [
      { ...service(MAIN_PAGE), label: 'Page' },
      ...PLACE_FIELDS,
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

/** Languages are chosen through translation options, which have their own limits and price. */
const LANGUAGE_FIELDS = ['label', 'value', 'displayHeading', 'sortOrder', 'isActive'];

/** The options of one list. */
export function optionsOf({ key, name, description }) {
  const { options } = LEGALIZATION_RESOURCES;
  const resource = { ...options, label: name, intro: description };
  if (key !== 'TRANSLATION_LANGUAGE') return resource;
  return {
    ...resource,
    singular: 'language',
    columns: options.columns.filter(({ label }) => ['Option', 'Internal value'].includes(label)),
    fields: options.fields.filter((field) => LANGUAGE_FIELDS.includes(field.name)),
  };
}
