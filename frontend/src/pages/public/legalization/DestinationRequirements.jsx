import { serviceTypeName } from '../../../constants/serviceTypes.js';

/** What a country asks for when a document will be used there. */
export function DestinationRequirements({ country }) {
  const { name, requirements, legalizationType } = country;
  if (!requirements && !legalizationType) return null;
  return (
    <section className="max-w-3xl">
      <h2 className="text-3xl font-extrabold">Requirements for {name}</h2>
      {legalizationType && (
        <p className="mt-3 text-lg font-semibold">{serviceTypeName(legalizationType)}</p>
      )}
      {requirements && (
        <p className="mt-3 text-lg leading-relaxed whitespace-pre-line text-muted">
          {requirements}
        </p>
      )}
    </section>
  );
}
