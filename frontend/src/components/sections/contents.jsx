import { useState } from 'react';
import { PATHS } from '../../constants/paths.js';
import { serviceTypeName } from '../../constants/serviceTypes.js';
import { RichContent } from '../common/RichContent.jsx';
import { DestinationList } from '../legalization/DestinationList.jsx';
import { EnquiryForm } from '../legalization/EnquiryForm.jsx';
import { PriceBreakdown } from '../legalization/PriceBreakdown.jsx';
import { QuoteCalculator } from '../legalization/QuoteCalculator.jsx';
import { ServiceList } from '../legalization/ServiceList.jsx';
import { Button } from '../ui/Button.jsx';
import { Checklist, PointList, ValueList } from './lists.jsx';
import { LightBox, SectionButtons } from './SectionParts.jsx';

/** The inside of each section. content: what registry.js read for it. */

/** Texts, lists and steps. A single one is named by the title of the section. */
export function Groups({ content: { groups, hasOneTitle } }) {
  return (
    <div className="max-w-3xl space-y-10">
      {groups.map(({ id, heading, body, items, isNumbered }) => (
        <div key={id}>
          {heading && !hasOneTitle && <h3 className="text-2xl font-bold break-words">{heading}</h3>}
          {body && (
            <p className="mt-3 mb-6 text-lg leading-relaxed break-words whitespace-pre-line text-muted">
              {body}
            </p>
          )}
          {items.length > 0 && (
            <div className={heading && !hasOneTitle ? 'mt-5' : ''}>
              <PointList
                items={items}
                isNumbered={isNumbered}
                titleAs={heading && !hasOneTitle ? 'h4' : 'h3'}
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export function Overview({ content }) {
  return (
    <div className="space-y-10">
      {content.html && <RichContent html={content.html} className="max-w-3xl" />}
      {content.groups.length > 0 && <Groups content={content} />}
    </div>
  );
}

export const Text = ({ content: { html } }) => <RichContent html={html} className="max-w-3xl" />;

export function Documents({ content: { items, questions } }) {
  return (
    <div className="space-y-10">
      {items.length > 0 && <Checklist items={items} />}
      {questions.length > 0 && (
        <div>
          {items.length > 0 && <h3 className="mb-4 text-xl font-bold">What we will ask you</h3>}
          <Checklist items={questions} />
        </div>
      )}
    </div>
  );
}

export function Eligibility({ content: { requirements, legalizationType, items } }) {
  return (
    <div className="space-y-8">
      {(requirements || legalizationType) && (
        <div>
          {legalizationType && (
            <p className="text-lg font-semibold">{serviceTypeName(legalizationType)}</p>
          )}
          {requirements && (
            <p className="mt-2 text-lg leading-relaxed break-words whitespace-pre-line text-muted">
              {requirements}
            </p>
          )}
        </div>
      )}
      {items.length > 0 && <PointList items={items} />}
    </div>
  );
}

/** The calculator opens on request here, because the top of the page usually has it already. */
function PricingCalculator({ quote, calculator }) {
  const [isOpen, setIsOpen] = useState(false);
  if (isOpen) {
    return (
      <div className={quote.total ? 'mt-6 border-t border-line pt-6' : ''}>
        <QuoteCalculator {...calculator} />
      </div>
    );
  }
  return (
    <>
      {!quote.total && (
        <p className="font-semibold">The price depends on your choices. Tell us what you need.</p>
      )}
      <Button className="mt-4 w-full" onClick={() => setIsOpen(true)}>
        Get your quote
      </Button>
    </>
  );
}

export function Pricing({ data, content: { quote, items } }) {
  return (
    <div className="space-y-8">
      {quote && (
        <LightBox className="max-w-xl">
          {quote.total && <PriceBreakdown quote={quote} />}
          <PricingCalculator key={data.key} quote={quote} calculator={data.calculator} />
        </LightBox>
      )}
      {items.length > 0 && <ValueList items={items} valueName="price" />}
    </div>
  );
}

export function Related({ content: { groups, hasOneTitle } }) {
  return (
    <div className="space-y-10">
      {groups.map(({ title, services, places }) => (
        <div key={title}>
          {!hasOneTitle && <h3 className="mb-4 text-2xl font-bold">{title}</h3>}
          {services ? <ServiceList services={services} /> : <DestinationList destinations={places} />}
        </div>
      ))}
    </div>
  );
}

/** The next step, on this page when it has a calculator and a form, and otherwise on their own. */
export function CallToAction({ data, section: { showsApply, showsContact } }) {
  const button = (id, label, href, style) => ({ id, label, href, style });
  return (
    <SectionButtons
      className="justify-center"
      buttons={[
        ...(showsApply
          ? [button('apply', 'Apply now', data.hasCalculator ? '#hero' : PATHS.APPLY, 'primary')]
          : []),
        ...(showsContact
          ? [button('contact', 'Contact us', data.hasForm ? '#contact' : PATHS.CONTACT, 'outline')]
          : []),
      ]}
    />
  );
}

export const Contact = ({ data }) => (
  <LightBox>
    <EnquiryForm key={data.key} {...data.enquiry} />
  </LightBox>
);
