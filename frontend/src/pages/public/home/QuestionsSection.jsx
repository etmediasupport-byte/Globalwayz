import { Plus } from 'lucide-react';
import { ButtonLink } from '../../../components/ui/ButtonLink.jsx';
import { PATHS } from '../../../constants/paths.js';
import { QUESTIONS } from './content.js';

export function QuestionsSection() {
  return (
    <section id="questions">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
        <div>
          <h2 className="text-3xl font-extrabold text-primary sm:text-4xl">Before you apply</h2>
          <p className="mt-4 text-lg leading-relaxed text-muted">
            Ready when you are. Creating an account is the first step.
          </p>
          <ButtonLink to={PATHS.REGISTER} className="mt-7">
            Apply for a visa
          </ButtonLink>
        </div>
        <div className="border-t border-accent/60">
          {QUESTIONS.map(({ question, answer }) => (
            <details key={question} className="group border-b border-accent/60">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 font-display text-lg font-bold [&::-webkit-details-marker]:hidden">
                {question}
                <Plus
                  aria-hidden="true"
                  className="shrink-0 text-primary transition-transform group-open:rotate-45"
                />
              </summary>
              <p className="max-w-prose pb-6 leading-relaxed text-muted">{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
