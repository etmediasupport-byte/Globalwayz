import { Check, Plus, Star } from 'lucide-react';

function Items({ type, items }) {
  if (items.length === 0) return null;

  const List = type === 'STEPS' ? 'ol' : 'ul';
  return (
    <List className="mt-6 space-y-5">
      {items.map(({ title, text }, index) => (
        <li key={index} className="flex gap-4">
          <span
            aria-hidden="true"
            className={`flex size-8 shrink-0 items-center justify-center rounded-full font-display font-bold ${
              type === 'STEPS' ? 'bg-primary text-white' : 'bg-teal'
            }`}
          >
            {type === 'STEPS' ? index + 1 : <Check className="size-4" strokeWidth={3} />}
          </span>
          <div className="pt-0.5">
            <h3 className="text-lg font-bold">{title}</h3>
            {text && (
              <p className="mt-1 leading-relaxed whitespace-pre-line text-muted">{text}</p>
            )}
          </div>
        </li>
      ))}
    </List>
  );
}

/** Shows the sections written in the admin dashboard. */
export function PageSections({ sections }) {
  return sections.map(({ id, type, heading, body, items }) => (
    <section key={id} className="max-w-3xl">
      <h2 className="text-3xl font-extrabold">{heading}</h2>
      {body && (
        <p className="mt-3 text-lg leading-relaxed whitespace-pre-line text-muted">{body}</p>
      )}
      <Items type={type} items={items} />
    </section>
  ));
}

export function Faqs({ faqs }) {
  if (faqs.length === 0) return null;
  return (
    <section className="max-w-3xl">
      <h2 className="text-3xl font-extrabold">Questions and answers</h2>
      <div className="mt-6 border-t border-line">
        {faqs.map(({ id, question, answer }) => (
          <details key={id} className="group border-b border-line">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-4 font-display text-lg font-bold [&::-webkit-details-marker]:hidden">
              {question}
              <Plus
                aria-hidden="true"
                className="shrink-0 transition-transform group-open:rotate-45"
              />
            </summary>
            <p className="pb-5 leading-relaxed whitespace-pre-line text-muted">{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function Reviews({ reviews }) {
  if (reviews.length === 0) return null;
  return (
    <section className="max-w-3xl">
      <h2 className="text-3xl font-extrabold">What customers say</h2>
      <ul className="mt-6 space-y-8">
        {reviews.map(({ id, customerName, rating, text }) => (
          <li key={id}>
            <p role="img" aria-label={`${rating} out of 5`} className="flex gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  aria-hidden="true"
                  className={`size-5 text-secondary ${star <= rating ? 'fill-current' : ''}`}
                />
              ))}
            </p>
            <blockquote className="mt-2 text-lg leading-relaxed whitespace-pre-line">
              {text}
            </blockquote>
            <p className="mt-2 font-semibold">{customerName}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
