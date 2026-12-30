import { useId, useRef, useState } from 'react';
import { RecordForm } from '../../../components/forms/RecordForm.jsx';
import { sendEnquiry } from '../../../services/legalizationService.js';

const FIELDS = [
  { name: 'name', label: 'Your name' },
  { name: 'email', label: 'Email', inputType: 'email' },
  { name: 'phone', label: 'Phone', inputType: 'tel', optional: true },
  { name: 'message', label: 'Your question', kind: 'textarea' },
];
const NO_OPTIONS = () => [];

/** places: the destination and issuing place of the page, when it has them. */
export function EnquiryForm({ slug, places }) {
  const trapId = useId();
  const trap = useRef(null);
  const [isSent, setIsSent] = useState(false);

  return (
    <section className="rounded-xl border border-line p-5 sm:p-7">
      <h2 className="text-2xl font-bold">Ask us a question</h2>
      {isSent ? (
        <p role="status" className="mt-4 text-lg">
          Thank you. We have received your question and will contact you.
        </p>
      ) : (
        <div className="mt-5">
          {/* Out of sight for people. Only automated spam fills it in. */}
          <div aria-hidden="true" className="sr-only">
            <label htmlFor={trapId}>Leave this empty</label>
            <input id={trapId} ref={trap} name="website" tabIndex={-1} autoComplete="off" />
          </div>
          <RecordForm
            fields={FIELDS}
            optionsFor={NO_OPTIONS}
            saveLabel="Send question"
            onSave={async (values) => {
              await sendEnquiry({ ...values, ...places, service: slug, website: trap.current.value });
              setIsSent(true);
            }}
          />
        </div>
      )}
    </section>
  );
}
