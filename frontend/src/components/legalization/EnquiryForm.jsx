import { useRef, useState } from 'react';
import { RecordForm } from '../forms/RecordForm.jsx';
import { sendEnquiry } from '../../services/legalizationService.js';
import { SpamTrap } from './SpamTrap.jsx';

const FIELDS = [
  { name: 'name', label: 'Your name' },
  { name: 'email', label: 'Email', inputType: 'email' },
  { name: 'phone', label: 'Phone', inputType: 'tel', optional: true },
  { name: 'message', label: 'Your question', kind: 'textarea' },
];
const NO_OPTIONS = () => [];

/**
 * slug: the service, when the page is about one
 * places: the destination and issuing place of the page, when it has them
 */
export function EnquiryForm({ slug, places, isPreview = false }) {
  const trap = useRef(null);
  const [isSent, setIsSent] = useState(false);

  return (
    <>
      {isSent ? (
        <p role="status" className="text-lg">
          Thank you. We have received your question and will contact you.
        </p>
      ) : (
        <div>
          <SpamTrap ref={trap} />
          <RecordForm
            fields={FIELDS}
            optionsFor={NO_OPTIONS}
            saveLabel="Send question"
            onSave={async (values) => {
              if (isPreview) throw new Error('This is a preview, so nothing was sent.');
              await sendEnquiry({ ...values, ...places, service: slug, website: trap.current.value });
              setIsSent(true);
            }}
          />
        </div>
      )}
    </>
  );
}
