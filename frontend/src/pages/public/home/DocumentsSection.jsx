import { Check } from 'lucide-react';
import { useState } from 'react';
import { VISA_TYPES } from './content.js';
import { VisaLabel } from './VisaLabel.jsx';

export function DocumentsSection() {
  const [selectedId, setSelectedId] = useState(VISA_TYPES[0].id);
  const selected = VISA_TYPES.find(({ id }) => id === selectedId);

  return (
    <section id="documents" className="bg-mist">
      <div className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="text-3xl font-extrabold text-primary sm:text-4xl">What will you need?</h2>
        <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted">
          Choose the reason for your trip to see the documents usually asked for.
        </p>

        <fieldset className="mt-8">
          <legend className="sr-only">Reason for travel</legend>
          <div className="flex flex-wrap gap-2.5">
            {VISA_TYPES.map(({ id, label }) => (
              <label
                key={id}
                className="flex min-h-11 cursor-pointer items-center rounded-full border border-primary/40 bg-white px-5 font-semibold text-primary transition-colors hover:border-primary has-checked:border-primary has-checked:bg-primary has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-secondary"
              >
                <input
                  type="radio"
                  name="visa-type"
                  value={id}
                  checked={id === selectedId}
                  onChange={() => setSelectedId(id)}
                  className="sr-only"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-8 grid items-center gap-10 rounded-2xl bg-white p-6 sm:p-10 lg:grid-cols-[1.2fr_1fr] lg:gap-14">
          <div aria-live="polite">
            <h3 className="text-2xl font-bold">{selected.label} visa</h3>
            <p className="mt-1 text-muted">{selected.purpose}</p>
            <ul className="mt-6 grid gap-x-8 gap-y-3.5 sm:grid-cols-2">
              {selected.documents.map((document) => (
                <li key={document} className="flex gap-3">
                  <Check
                    aria-hidden="true"
                    strokeWidth={3}
                    className="mt-1 size-4 shrink-0 text-secondary"
                  />
                  {document}
                </li>
              ))}
            </ul>
            <p className="mt-7 border-t border-accent/40 pt-5 text-sm leading-relaxed text-muted">
              This is a general guide. The final list depends on your destination and nationality.
            </p>
          </div>
          <div className="mx-auto hidden w-full max-w-md sm:block">
            <VisaLabel type={selected.label} />
          </div>
        </div>
      </div>
    </section>
  );
}
