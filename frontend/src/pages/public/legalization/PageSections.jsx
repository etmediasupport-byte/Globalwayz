import { FaqList, PointList, ReviewList } from '../../../components/sections/lists.jsx';
import { fromFaq, fromReview, fromStep } from '../../../components/sections/records.js';

/** The sections of the main legalization page, written in the admin dashboard. */
export function PageSections({ sections }) {
  return sections.map(({ id, heading, body, items }) => (
    <section key={id} className="max-w-3xl">
      <h2 className="text-3xl font-extrabold">{heading}</h2>
      {body && (
        <p className="mt-3 text-lg leading-relaxed whitespace-pre-line text-muted">{body}</p>
      )}
      {items.length > 0 && (
        <div className="mt-6">
          <PointList items={items} />
        </div>
      )}
    </section>
  ));
}

export function Steps({ steps }) {
  if (steps.length === 0) return null;
  return (
    <section className="max-w-3xl">
      <h2 className="mb-6 text-3xl font-extrabold">Step by step</h2>
      <PointList items={steps.map(fromStep)} isNumbered />
    </section>
  );
}

export function Faqs({ faqs }) {
  if (faqs.length === 0) return null;
  return (
    <section className="max-w-3xl">
      <h2 className="mb-6 text-3xl font-extrabold">Questions and answers</h2>
      <FaqList items={faqs.map(fromFaq)} />
    </section>
  );
}

export function Reviews({ reviews }) {
  if (reviews.length === 0) return null;
  return (
    <section className="max-w-3xl">
      <h2 className="mb-6 text-3xl font-extrabold">What customers say</h2>
      <ReviewList items={reviews.map(fromReview)} />
    </section>
  );
}
