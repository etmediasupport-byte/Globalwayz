import { ButtonLink } from '../../../components/ui/ButtonLink.jsx';
import { PATHS } from '../../../constants/paths.js';

export function PartnersSection() {
  return (
    <section id="partners" className="relative overflow-hidden bg-primary text-white">
      <svg
        viewBox="0 0 1200 400"
        fill="none"
        preserveAspectRatio="xMaxYMid slice"
        aria-hidden="true"
        className="absolute inset-0 hidden size-full lg:block"
      >
        <defs>
          <linearGradient id="partner-sweep" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0.1" className="[stop-color:var(--primary)]" />
            <stop offset="0.6" className="[stop-color:var(--sky-blue)]" />
            <stop offset="1" className="[stop-color:var(--teal)]" />
          </linearGradient>
        </defs>
        <path d="M700 470C860 420 1090 300 1260 20" strokeWidth="60" stroke="url(#partner-sweep)" />
        <path d="M820 470C960 420 1130 330 1260 160" strokeWidth="6" className="stroke-teal" />
      </svg>
      <div className="relative mx-auto max-w-6xl px-5 py-20">
        <h2 className="max-w-xl text-3xl font-extrabold sm:text-4xl">
          Run a travel agency? Keep every client’s visa in one place.
        </h2>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/85">
          Partner accounts are for agents who apply on behalf of others. Add travellers, collect
          their documents and follow each application without chasing emails.
        </p>
        <ButtonLink to={PATHS.REGISTER} variant="teal" className="mt-8">
          Register as a partner
        </ButtonLink>
      </div>
    </section>
  );
}
