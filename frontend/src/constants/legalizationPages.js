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
    tabs: ['pages', 'heroes', 'sections'],
  },
  {
    path: 'required-documents',
    label: 'Required Documents Management',
    tabs: ['documents'],
  },
  { path: 'process-steps', label: 'Process Steps Management', tabs: ['steps'] },
  { path: 'pricing', label: 'Pricing Rules and Simulator', tabs: ['prices', 'simulator'] },
  {
    path: 'processing-time',
    label: 'Processing Time',
    tabs: ['processing-options', 'processing-times'],
  },
  {
    path: 'master-data',
    label: 'Dropdowns and Master Data',
    tabs: ['master-data', 'option-lists'],
  },
  {
    path: 'form-builder',
    label: 'Application Form Builder',
    tabs: ['forms', 'fields', 'preview'],
  },
  {
    path: 'applications',
    label: 'Applications and Enquiries',
    tabs: ['applications', 'enquiries', 'statuses', 'audit'],
  },
  { path: 'tracking', label: 'Application Tracking', tabs: ['tracking'] },
  { path: 'faqs', label: 'FAQ Management', tabs: ['faqs'] },
  { path: 'reviews', label: 'Reviews Management', tabs: ['reviews'] },
  { path: 'notifications', label: 'Notification Settings', tabs: ['notifications'] },
  { path: 'seo', label: 'SEO Management', tabs: ['seo'] },
]);
