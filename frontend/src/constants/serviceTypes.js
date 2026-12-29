// Values match LegalizationServiceType in backend/prisma/schema.prisma.
export const SERVICE_TYPES = Object.freeze([
  { id: 'APOSTILLE', name: 'Apostille' },
  { id: 'ATTESTATION', name: 'Attestation' },
  { id: 'LEGALIZATION', name: 'Legalization' },
]);

export const serviceTypeName = (type) => SERVICE_TYPES.find(({ id }) => id === type)?.name;
