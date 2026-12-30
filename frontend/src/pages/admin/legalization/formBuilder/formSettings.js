/** Where a form is used, such as "Degree, used in France, issued in Kerala, India". */
export const usedFor = ({ service, country, originCountry, state }) =>
  [
    service?.name ?? 'Every service',
    country && `used in ${country.name}`,
    originCountry && `issued in ${[state?.name, originCountry.name].filter(Boolean).join(', ')}`,
  ]
    .filter(Boolean)
    .join(', ');

export const NAME_FIELDS = [
  { name: 'name', label: 'Name', hint: 'Only staff see this.' },
  { name: 'description', label: 'Notes', kind: 'textarea', optional: true },
];
