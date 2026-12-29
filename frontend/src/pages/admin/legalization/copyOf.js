/** Starting values for a duplicate: switched off, and changed where a value must be unique. */
export function copyOf(values, fields) {
  const copy = { ...values, id: undefined, isActive: false, isPublished: false };
  for (const { name, onCopy } of fields) {
    if (onCopy === 'rename') copy[name] = `${values[name]} copy`;
    if (onCopy === 'clear') copy[name] = '';
  }
  return copy;
}
