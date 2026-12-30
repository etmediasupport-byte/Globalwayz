import { ADDRESS_LIMITS } from '../../utils/formRules.js';
import { Field } from '../forms/Field.jsx';
import { Group } from './Group.jsx';

/** errors: messages by part, such as { city: 'Enter the city' }. "" is for the whole address. */
export function AddressField({ field, value, errors, countries, states, onChange }) {
  const isOffered = (part) => (place) =>
    place.isActive || field.hasAllPlaces || place.id === value[part];
  const statesThere = states
    .filter(({ countryId }) => countryId === value.countryId)
    .filter(isOffered('stateId'));
  // An address is either empty or complete, so these are only optional together.
  const part = (name, label, extra) => (
    <Field
      label={label}
      value={value[name] ?? ''}
      error={errors[name]}
      maxLength={ADDRESS_LIMITS[name]}
      onChange={(text) => onChange({ ...value, [name]: text })}
      {...extra}
    />
  );
  return (
    <Group field={field} error={errors['']}>
      <div className="grid gap-4 rounded-lg border border-line p-4 @lg:grid-cols-2">
        <div className="@lg:col-span-2">
          {part('line1', 'Address line 1', { autoComplete: 'address-line1' })}
        </div>
        <div className="@lg:col-span-2">
          {part('line2', 'Address line 2', { autoComplete: 'address-line2', optional: true })}
        </div>
        {part('countryId', 'Country', {
          kind: 'select',
          options: countries.filter(isOffered('countryId')),
          onChange: (countryId) => onChange({ ...value, countryId, stateId: '', region: '' }),
        })}
        {statesThere.length > 0
          ? part('stateId', 'State', { kind: 'select', options: statesThere, optional: true })
          : part('region', 'State or region', { autoComplete: 'address-level1', optional: true })}
        {part('city', 'City', { autoComplete: 'address-level2' })}
        {part('postalCode', 'Postal or ZIP code', { autoComplete: 'postal-code', optional: true })}
      </div>
    </Group>
  );
}
