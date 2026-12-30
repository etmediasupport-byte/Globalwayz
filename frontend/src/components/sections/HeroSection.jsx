import { useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { getLegalizationService } from '../../services/legalizationService.js';
import { imageUrl } from '../../utils/images.js';
import { sectionBackground } from '../../utils/sectionBackground.js';
import { CONTROL } from '../forms/controlStyles.js';
import { CountryFlag } from '../legalization/CountryFlag.jsx';
import { PriceCalculator } from '../legalization/PriceCalculator.jsx';
import { ServiceIcon } from '../legalization/ServiceIcon.jsx';
import { LightBox, SectionButtons, SectionImages } from './SectionParts.jsx';

/** On the page of a place the customer chooses the service first. */
function PlaceCalculator({ services, initial, isPreview, fetchQuote }) {
  const id = useId();
  const [slug, setSlug] = useState(services.length === 1 ? services[0].slug : '');
  const { data, error } = useQuery({
    queryKey: ['legalization', 'service', slug, {}],
    queryFn: ({ signal }) => getLegalizationService(slug, {}, { signal }),
    enabled: Boolean(slug),
  });
  return (
    <>
      <div className="mb-4">
        <label htmlFor={id} className="mb-1.5 block font-semibold">
          Service
        </label>
        <select
          id={id}
          value={slug}
          onChange={(event) => setSlug(event.target.value)}
          className={CONTROL}
        >
          <option value="">Choose…</option>
          {services.map((service) => (
            <option key={service.id} value={service.slug}>
              {service.name}
            </option>
          ))}
        </select>
      </div>
      {!slug && <p className="text-muted">Choose a service to see its price.</p>}
      {error && <p className="text-red-700">The price could not be loaded. {error.message}</p>}
      {slug && !data && !error && <p className="text-muted">Loading…</p>}
      {data && (
        <PriceCalculator
          key={slug}
          slug={slug}
          isPreview={isPreview}
          fetchQuote={(choices, options) => fetchQuote(data, choices, options)}
          lists={data}
          initial={initial}
        />
      )}
    </>
  );
}

function CalculatorBox({ calculator }) {
  return (
    <LightBox className="lg:row-span-2">
      <h2 className="mb-5 text-2xl font-bold">Check the price</h2>
      {calculator.services ? (
        <PlaceCalculator {...calculator} />
      ) : (
        <PriceCalculator {...calculator} />
      )}
    </LightBox>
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
    <section id={id} className={className} style={style}>
      <div
        className={`mx-auto grid max-w-6xl items-start gap-x-14 gap-y-10 px-5 py-10 sm:py-14 ${
          calculator ? 'lg:grid-cols-[1.45fr_1fr]' : first ? 'lg:grid-cols-2' : ''
        }`}
      >
        <div className="min-w-0">
          {section.icon && (
            <ServiceIcon name={section.icon} className="mb-4 size-10 text-secondary" />
          )}
          {hero.eyebrow && <p className="font-semibold text-secondary">{hero.eyebrow}</p>}
          <Title className="flex items-center gap-4 text-4xl leading-tight font-extrabold tracking-tight break-words sm:text-5xl">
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
        </div>
        {calculator && <CalculatorBox key={data.key} calculator={calculator} />}
        {first && (
          <div className="min-w-0 space-y-4">
            <img
              src={imageUrl(first.src)}
              alt={first.alt}
              className="aspect-16/9 w-full rounded-2xl object-cover"
            />
            <SectionImages images={more} />
          </div>
        )}
      </div>
    </section>
  );
}
