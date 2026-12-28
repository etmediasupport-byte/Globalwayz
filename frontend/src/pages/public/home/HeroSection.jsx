import { ButtonLink } from '../../../components/ui/ButtonLink.jsx';
import { PATHS } from '../../../constants/paths.js';
import { VisaLabel } from './VisaLabel.jsx';

/** The logo's "G", globe and teal sweep, drawn at page scale behind the visa. */
function GlobeMark() {
  return (
    <svg viewBox="0 0 600 520" fill="none" aria-hidden="true" className="absolute inset-0 size-full">
      <defs>
        <linearGradient id="hero-ring" x1="90" y1="440" x2="500" y2="60" gradientUnits="userSpaceOnUse">
          <stop className="[stop-color:var(--primary)]" />
          <stop offset="0.55" className="[stop-color:var(--secondary)]" />
          <stop offset="1" className="[stop-color:var(--sky-blue)]" />
        </linearGradient>
        <linearGradient id="hero-sweep" x1="40" y1="400" x2="380" y2="500" gradientUnits="userSpaceOnUse">
          <stop className="[stop-color:var(--teal)]" />
          <stop offset="1" className="[stop-color:var(--sky-blue)]" />
        </linearGradient>
      </defs>
      <circle cx="342" cy="248" r="176" className="fill-mist" />
      <g strokeWidth="1.5" className="stroke-sky-blue/50">
        <circle cx="342" cy="248" r="176" />
        <ellipse cx="342" cy="248" rx="64" ry="176" />
        <ellipse cx="342" cy="248" rx="128" ry="176" />
        <path d="M166 248h352M190 160h304M190 336h304" />
      </g>
      <path d="M470 95A232 232 0 1 0 500 370A205 205 0 1 1 470 95Z" fill="url(#hero-ring)" />
      <path d="M34 322C-28 436 150 548 420 486 236 500 48 440 92 306 66 298 46 302 34 322Z" fill="url(#hero-sweep)" />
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
          <GlobeMark />
          <div className="absolute top-[27%] left-[13%] w-[78%] rotate-[5deg]">
            <VisaLabel type="Tourist" />
          </div>
        </div>
      </div>
    </section>
  );
}
