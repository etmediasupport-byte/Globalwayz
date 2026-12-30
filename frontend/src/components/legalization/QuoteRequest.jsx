import { useRef, useState } from 'react';
import { sendEnquiry } from '../../services/legalizationService.js';
import { formatMoney } from '../../utils/money.js';
import { RecordForm } from '../forms/RecordForm.jsx';
import { Button } from '../ui/Button.jsx';
import { SpamTrap } from './SpamTrap.jsx';

const FIELDS = [
  { name: 'name', label: 'Your name' },
  { name: 'email', label: 'Email', inputType: 'email' },
  { name: 'phone', label: 'Phone', inputType: 'tel', optional: true },
  { name: 'message', label: 'Anything we should know?', kind: 'textarea', optional: true },
];
const NO_OPTIONS = () => [];

/**
 * Lets the customer send the choices they made. The server works out the price again and saves that.
 * slug: the service. hasPrice: whether the customer sees a price for these choices.
 */
export function QuoteRequest({ slug, choices, hasPrice, isPreview = false, isDisabled = false }) {
  const trap = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [sent, setSent] = useState(null); // { choices, quote }
  const chosen = JSON.stringify(choices);

  // Other choices can be sent again.
  if (sent?.choices === chosen) {
    const saved = sent.quote;
    return (
      <p role="status" className="mt-4 rounded-lg bg-mist p-4 font-medium">
        {saved.total
          ? `Thank you. We saved your price of ${formatMoney(saved.total, saved.currency)} and will contact you.`
          : 'Thank you. We will work out a price and send it to you.'}
      </p>
    );
  }
  return (
    <>
      {!hasPrice && (
        <p className="font-semibold">
          We work out the price for these choices individually. Ask us for a quote.
        </p>
      )}
      {!isOpen && (
        <Button className="mt-4 w-full" disabled={isDisabled} onClick={() => setIsOpen(true)}>
          {hasPrice ? 'Continue with this price' : 'Request Custom Quote'}
        </Button>
      )}
      {isOpen && (
        <div className="mt-5 border-t border-line pt-5">
          <SpamTrap ref={trap} />
          <RecordForm
            fields={FIELDS}
            optionsFor={NO_OPTIONS}
            saveLabel={hasPrice ? 'Send' : 'Request Custom Quote'}
            onCancel={() => setIsOpen(false)}
            onSave={async (values) => {
              if (isPreview) throw new Error('This is a preview, so nothing was sent.');
              const quote = await sendEnquiry({
                ...choices,
                ...values,
                kind: 'QUOTE',
                service: slug,
                website: trap.current.value,
              });
              setSent({ choices: chosen, quote: quote ?? {} });
            }}
          />
        </div>
      )}
    </>
  );
}
