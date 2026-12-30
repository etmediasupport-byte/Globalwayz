import { CalendarClock, Files, IndianRupee } from 'lucide-react';
import { imageUrl } from '../../utils/images.js';
import { sectionBackground } from '../../utils/sectionBackground.js';
import { CountryFlag } from '../legalization/CountryFlag.jsx';
import { QuoteCalculator } from '../legalization/QuoteCalculator.jsx';
import { ServiceIcon } from '../legalization/ServiceIcon.jsx';
import { LightBox, SectionButtons, SectionImages } from './SectionParts.jsx';

const FACT_ICONS = { price: IndianRupee, time: CalendarClock, documents: Files };

/** facts: [{ id, label, value }] from the records of the page. */
function Facts({ facts }) {
  if (facts.length === 0) return null;
  return (
    <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-5 border-t border-line pt-6">
      {facts.map(({ id, label, value }) => {
        const Icon = FACT_ICONS[id];
        return (
          <div key={id} className="flex items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-background text-secondary shadow-sm">
              <Icon aria-hidden="true" className="size-5" strokeWidth={1.8} />
            </span>
            <div>
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="font-display text-lg leading-tight font-bold">{value}</dd>
            </div>
          </div>
        );
      })}
    </dl>
  );
}

/** Whatever is not written in the section comes from the service or place itself. */
export function HeroSection({ section, data, id, isMain }) {
  const { hero } = data;
  const { className, style } = sectionBackground(section.background);
  const calculator = section.showsCalculator ? data.calculator : null;
  const images = section.images.length > 0 ? section.images : [{ src: hero.image, alt: '' }];
  const shownImages = images.filter(({ src }) => src);
  const subtitle = section.subtitle || hero.summary;
  const description = section.description || hero.description;
  const Title = isMain ? 'h1' : 'h2';
  const [first, ...more] = shownImages;

  return (
    <section
      id={id}
      className={className || 'bg-linear-to-b from-mist to-background'}
      style={style}
    >
      <div
        className={`mx-auto grid max-w-6xl items-start gap-x-14 gap-y-10 px-5 py-10 sm:py-16 ${
          calculator ? 'lg:grid-cols-[1.45fr_1fr] lg:grid-rows-[auto_1fr]' : first ? 'lg:grid-cols-2' : ''
        }`}
      >
        <div className="min-w-0">
          {section.icon && (
            <ServiceIcon name={section.icon} className="mb-4 size-10 text-secondary" />
          )}
          {hero.eyebrow && <p className="font-semibold text-secondary">{hero.eyebrow}</p>}
          <Title className="mt-1 flex items-center gap-4 text-4xl leading-tight font-extrabold tracking-tight break-words sm:text-5xl lg:text-[3.5rem]">
            {hero.country && <CountryFlag country={hero.country} className="h-9 w-13" />}
            <span className="min-w-0">{section.title || hero.title}</span>
          </Title>
          {hero.note}
          {subtitle && <p className="mt-5 text-xl leading-relaxed text-muted">{subtitle}</p>}
          {description && (
            <p className="mt-5 max-w-prose leading-relaxed break-words whitespace-pre-line">
              {description}
            </p>
          )}
          <SectionButtons buttons={section.buttons} className="mt-8" />
          <Facts facts={data.facts} />
        </div>
        {calculator && (
          <LightBox className="min-w-0 overflow-hidden shadow-xl shadow-primary/8 lg:row-span-2">
            <div aria-hidden="true" className="-mx-5 -mt-5 mb-6 h-1.5 bg-brand sm:-mx-7 sm:-mt-7" />
            <h2 className="mb-5 text-2xl font-bold">Get Instant Quote and Timeline</h2>
            <QuoteCalculator key={data.key} {...calculator} />
          </LightBox>
        )}
        {first && (
          <div className="min-w-0 space-y-4">
            <img
              src={imageUrl(first.src)}
              alt={first.alt}
              fetchPriority="high"
              className="aspect-16/9 w-full rounded-2xl object-cover shadow-lg shadow-primary/10"
            />
            <SectionImages images={more} />
          </div>
        )}
      </div>
    </section>
  );
}
