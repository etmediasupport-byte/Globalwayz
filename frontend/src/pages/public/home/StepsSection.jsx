import { Check } from 'lucide-react';
import { STEPS } from './content.js';

export function StepsSection() {
  return (
    <section id="how-it-works" className="border-t border-accent/40">
      <div className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="max-w-xl text-3xl font-extrabold text-primary sm:text-4xl">
          Four steps from plan to decision
        </h2>
        <ol className="mt-12 grid lg:grid-cols-4">
          {STEPS.map(({ title, text }, index) => {
            const isLast = index === STEPS.length - 1;
            return (
              <li
                key={title}
                className="relative grid grid-cols-[3rem_1fr] gap-x-5 pb-10 last:pb-0 lg:block lg:pr-8 lg:pb-0"
              >
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className="absolute top-12 bottom-0 left-6 border-l-2 border-dashed border-accent lg:top-6 lg:right-0 lg:bottom-auto lg:left-12 lg:border-t-2 lg:border-l-0"
                  />
                )}
                <span
                  aria-hidden="true"
                  className={`relative flex size-12 items-center justify-center rounded-full font-display text-lg font-bold ${
                    isLast ? 'bg-secondary text-dark' : 'bg-primary text-white'
                  }`}
                >
                  {isLast ? <Check strokeWidth={3} /> : index + 1}
                </span>
                <div className="lg:mt-6">
                  <h3 className="text-xl font-bold">{title}</h3>
                  <p className="mt-2 leading-relaxed text-muted">{text}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
