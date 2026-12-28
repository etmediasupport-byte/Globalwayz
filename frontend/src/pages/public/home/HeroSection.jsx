import { Plane } from 'lucide-react';
import { ButtonLink } from '../../../components/ui/ButtonLink.jsx';
import { PATHS } from '../../../constants/paths.js';
import { VisaLabel } from './VisaLabel.jsx';

/** The two sweeps from the logo, drawn at page scale behind the visa. */
function Sweep() {
  return (
    <svg viewBox="0 0 600 520" fill="none" aria-hidden="true" className="absolute inset-0 size-full">
      <circle cx="300" cy="262" r="222" className="fill-mist" />
      <path
        d="M250 500C70 478-6 372 62 268 136 156 330 82 532 52"
        pathLength="1"
        strokeDasharray="1"
        strokeWidth="16"
        strokeLinecap="round"
        className="animate-draw stroke-primary"
      />
      <path
        d="M292 502c120 6 222-22 282-92"
        pathLength="1"
        strokeDasharray="1"
        strokeWidth="9"
        strokeLinecap="round"
        className="animate-draw stroke-secondary [animation-delay:0.5s]"
      />
    </svg>
  );
}

export function HeroSection() {
  return (
    <section className="overflow-hidden">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-14 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:py-20">
        <div>
          <h1 className="text-[clamp(2.6rem,6vw,4.25rem)] leading-[1.03] font-extrabold tracking-tight text-primary">
            Your visa application, in good order.
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted">
            Know which documents you need, have them checked before they are submitted, and see where
            your application stands.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <ButtonLink to={PATHS.REGISTER}>Apply for a visa</ButtonLink>
            <ButtonLink to="/#documents" variant="outline">
              See what you need
            </ButtonLink>
          </div>
        </div>

        <div className="relative mx-auto aspect-[600/520] w-full max-w-xl">
          <Sweep />
          <Plane
            aria-hidden="true"
            strokeWidth={0}
            className="absolute top-[1%] right-[1%] size-[14%] rotate-[34deg] fill-primary"
          />
          <div className="absolute top-[27%] left-[13%] w-[78%] rotate-[5deg]">
            <VisaLabel type="Tourist" />
          </div>
        </div>
      </div>
    </section>
  );
}
