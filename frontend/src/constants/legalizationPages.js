/**
 * The pages of Apostille Management, in menu order.
 * tabs: entries of LEGALIZATION_RESOURCES (pages/admin/legalization/resources.js), or the name of
 * a custom view in LegalizationAdminPage.jsx.
 */
export const LEGALIZATION_PAGES = Object.freeze([
  { path: '', label: 'Overview', tabs: ['overview'] },
  { path: 'service-categories', label: 'Service Categories', tabs: ['categories'] },
  { path: 'services', label: 'All Services', tabs: ['services'] },
  { path: 'countries', label: 'Countries', tabs: ['countries'] },
  { path: 'states-and-cities', label: 'States and Cities', tabs: ['states', 'cities'] },
  { path: 'service-mapping', label: 'Service Mapping', tabs: ['mappings'] },
  {
    path: 'page-content',
    label: 'Page Content Management',
    tabs: ['pages', 'heroes', 'sections', 'steps'],
  },
  { path: 'required-documents', label: 'Required Documents', tabs: ['documents'] },
  { path: 'pricing', label: 'Pricing Rules and Simulator', tabs: ['prices', 'simulator'] },
  {
    path: 'processing-time',
    label: 'Processing Time',
    tabs: ['processing-options', 'processing-times'],
  },
  { path: 'visa-categories', label: 'Visa Categories', tabs: ['visa-categories'] },
  { path: 'translations', label: 'Translation Options', tabs: ['translations'] },
  {
    path: 'form-builder',
    label: 'Application Form Builder',
    tabs: ['fields', 'option-lists', 'options', 'preview'],
  },
  {
    path: 'applications',
    label: 'Applications and Enquiries',
    tabs: ['applications', 'enquiries'],
  },
  { path: 'tracking', label: 'Application Tracking', tabs: ['tracking'] },
  { path: 'faqs', label: 'FAQs Management', tabs: ['faqs'] },
  { path: 'reviews', label: 'Reviews Management', tabs: ['reviews'] },
  { path: 'notifications', label: 'Notification Settings', tabs: ['notifications'] },
  { path: 'seo', label: 'SEO Management', tabs: ['seo'] },
]);
