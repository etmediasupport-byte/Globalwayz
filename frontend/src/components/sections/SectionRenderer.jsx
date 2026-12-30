import { useEffect } from 'react';
import { sectionType } from '../../constants/sectionTypes.js';
import { HeroSection } from './HeroSection.jsx';
import { hasOwnContent, SECTIONS } from './registry.js';
import { SectionFrame } from './SectionFrame.jsx';
import { StructuredData } from './StructuredData.jsx';

/** Links such as #documents go to the first section of that type, and #documents-2 to the next. */
function withAnchors(sections) {
  const counts = {};
  return sections.map((section) => {
    counts[section.type] = (counts[section.type] ?? 0) + 1;
    const count = counts[section.type];
    return { section, anchor: count === 1 ? section.type : `${section.type}-${count}` };
  });
}

function Section({ section, data, anchor }) {
  const definition = SECTIONS[section.type];
  // An older website may not know a new type yet.
  if (!definition) return null;
  const content = definition.read(section, data);
  if (!content && !hasOwnContent(section)) return null;
  const { View, layout } = definition;
  return (
    <SectionFrame
      id={anchor}
      section={section}
      title={section.title || content?.title || sectionType(section.type).autoTitle}
      layout={layout}
    >
      {content && <View section={section} data={data} content={content} />}
    </SectionFrame>
  );
}

/**
 * Draws a page from its sections, in their order. This is the only place that does so, for services,
 * countries, states, cities and combinations alike. A section without content is left out completely.
 *
 * data: made by pageData.jsx from what the API returns for the page
 */
export function SectionRenderer({ sections, data: page }) {
  // The section a link points to exists only now, after the page was loaded.
  useEffect(() => {
    const anchor = window.location.hash.slice(1);
    if (anchor) document.getElementById(anchor)?.scrollIntoView?.();
  }, []);

  const main = sections.find(({ type }) => type === 'hero');
  const data = {
    ...page,
    hasCalculator: Boolean(page.calculator && main?.showsCalculator),
    hasForm: sections.some(({ type, showsForm }) => type === 'contact' && showsForm),
  };
  const faqs = sections
    .filter(({ type }) => type === 'faqs')
    .flatMap((section) => SECTIONS.faqs.read(section, data)?.items ?? []);
  return (
    <>
      {!data.enquiry.isPreview && <StructuredData trail={data.trail} faqs={faqs} />}
      {!main && <h1 className="sr-only">{data.hero.title}</h1>}
      {withAnchors(sections).map(({ section, anchor }) =>
        section.type === 'hero' ? (
          <HeroSection
            key={section.id}
            id={anchor}
            section={section}
            data={data}
            isMain={section === main}
          />
        ) : (
          <Section key={section.id} anchor={anchor} section={section} data={data} />
        ),
      )}
    </>
  );
}
