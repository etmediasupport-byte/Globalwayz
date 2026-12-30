import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LoadingScreen } from '../../../components/common/LoadingScreen.jsx';
import { RecordForm } from '../../../components/forms/RecordForm.jsx';
import { QuoteCalculator } from '../../../components/legalization/QuoteCalculator.jsx';
import { LoadError } from '../../../components/ui/LoadError.jsx';
import { PATHS } from '../../../constants/paths.js';
import { useLegalizationOverview } from '../../../hooks/useLegalizationOverview.js';
import { usePageMeta } from '../../../hooks/usePageMeta.js';
import { applyForQuote, openQuote } from '../../../services/legalizationService.js';
import { toAnswerFields } from '../../../utils/answerFields.js';
import { ApplicationSent } from './ApplicationSent.jsx';
import { QuoteSummary } from './QuoteSummary.jsx';
import { TemplateForm } from './TemplateForm.jsx';

const META = { title: 'Apostille application | Globalwayz' };
const ENDED = ['QUOTE_NOT_FOUND', 'VALIDATION_ERROR'];

const CUSTOMER_FIELDS = [
  { name: 'customerName', label: 'Full name' },
  { name: 'email', label: 'Email', inputType: 'email' },
  { name: 'phone', label: 'Phone number', inputType: 'tel', hint: 'With the country code.' },
];
const DELIVERY_FIELDS = [
  { name: 'deliveryHeading', label: 'Where we send the finished document', kind: 'heading' },
  {
    name: 'deliveryCountryId',
    label: 'Delivery country',
    kind: 'select',
    options: 'countries',
    optional: true,
    hint: 'This does not change your price. You can also tell us later.',
  },
  {
    name: 'deliveryStateId',
    label: 'Delivery state',
    kind: 'select',
    options: 'states',
    optional: true,
    filterOption: (state, { deliveryCountryId }) => state.countryId === deliveryCountryId,
    showIf: ({ deliveryCountryId }) => Boolean(deliveryCountryId),
  },
  { name: 'deliveryAddress', label: 'Address', kind: 'textarea', optional: true },
];

const isFile = ({ type }) => type === 'FILE';

const STEPS = [
  'Choose the service and where you will use the document.',
  'See the price and the time at once.',
  'Add your details and documents, and send the application.',
];

function Message({ title, children }) {
  return (
    <div className="mx-auto max-w-2xl px-5 py-16">
      <h1 className="text-3xl font-extrabold sm:text-4xl">{title}</h1>
      <div className="mt-4 text-lg leading-relaxed text-muted">{children}</div>
      <Link
        to={PATHS.LEGALIZATION}
        className="mt-8 inline-flex min-h-12 items-center rounded-lg bg-primary px-6 font-semibold text-white hover:bg-secondary"
      >
        See all services
      </Link>
    </div>
  );
}

const Card = ({ children }) => (
  <div className="rounded-xl border border-line bg-white p-5 sm:p-7">{children}</div>
);

/** The questions of the service, where no form was made. */
function ServiceForm({ token, data, onSent }) {
  const { customer, answers } = data;
  const files = data.fields.filter(isFile);
  const questions = toAnswerFields(
    data.fields.filter((field) => !isFile(field)),
    data.fixedOptionIds,
  );
  return (
    <Card>
      <h2 className="mb-5 text-xl font-bold">Your details</h2>
      <RecordForm
        fields={[
          ...CUSTOMER_FIELDS,
          ...(questions.length > 0
            ? [{ name: 'questionsHeading', label: 'About your document', kind: 'heading' }]
            : []),
          ...questions,
          ...DELIVERY_FIELDS,
        ]}
        values={{
          customerName: customer.name,
          email: customer.email,
          phone: customer.phone,
          answers,
        }}
        optionsFor={({ options = [] }) => (typeof options === 'string' ? data[options] : options)}
        saveLabel="Send application"
        onSave={async (values) =>
          onSent({
            reference: await applyForQuote({ ...values, token }),
            order: { data, quote: data.quote },
          })
        }
      />
      {files.length > 0 && (
        <div className="mt-6 rounded-lg bg-mist p-4">
          <p className="font-semibold">We will ask you for these documents afterwards</p>
          <ul className="mt-2 list-disc pl-5 text-muted">
            {files.map(({ id, label }) => (
              <li key={id}>{label}</li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

/** Without a quote yet: an application starts with one. */
function StartPage() {
  const { data, error, isPending, refetch } = useLegalizationOverview();
  if (isPending) return <LoadingScreen />;
  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-20">
        <LoadError title="This page could not be loaded" error={error} onRetry={refetch} />
      </div>
    );
  }
  if (data.services.length === 0) {
    return (
      <Message title="Apostille application">
        <p>
          You cannot apply online yet.{' '}
          <Link to={PATHS.CONTACT} className="font-semibold text-primary underline">
            Contact us
          </Link>{' '}
          and we will help you with your documents.
        </p>
      </Message>
    );
  }
  return (
    <div className="mx-auto grid max-w-6xl items-start gap-10 px-5 py-10 sm:py-14 lg:grid-cols-2">
      <div>
        <h1 className="text-3xl font-extrabold sm:text-4xl">Apostille application</h1>
        <ol className="mt-6 max-w-prose list-decimal space-y-3 pl-6 text-lg text-muted">
          {STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>
      <Card>
        <QuoteCalculator services={data.services} />
      </Card>
    </div>
  );
}

/** Continues with a saved quote. Its secret is after the # of the address. */
export default function ApplyPage() {
  usePageMeta(META);
  const token = useLocation().hash.slice(1);
  const [sent, setSent] = useState(null);
  // Replaces what was loaded first: { data, round, isAfterOrder, isChanged }.
  const [reopened, setReopened] = useState({ round: 0 });
  const first = useQuery({
    queryKey: ['legalization', 'saved-quote', token],
    queryFn: ({ signal }) => openQuote(token, { signal }),
    enabled: Boolean(token) && !sent,
    // The form is filled in from this once. Loading it again must not disturb the customer.
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
  const { refetch } = first;
  const data = reopened.data ?? first.data;
  const error = reopened.error ?? first.error;

  /** changed: the quote with its new choices. Without it, the form itself was changed. */
  const reopen = async (changed) => {
    const show = (values) => setReopened(({ round }) => ({ ...values, round: round + 1 }));
    if (changed) {
      show({ data: changed, isAfterOrder: true });
      return;
    }
    try {
      show({ data: await openQuote(token), isChanged: true });
    } catch (openError) {
      if (!ENDED.includes(openError.code)) throw openError;
      show({ error: openError });
    }
  };

  if (sent) return <ApplicationSent {...sent} />;
  if (data?.applicationReference) return <ApplicationSent reference={data.applicationReference} />;
  if (!token) return <StartPage />;
  if (ENDED.includes(error?.code)) {
    return (
      <Message title="This quote is not available">
        <p>The link is not complete, or the quote has expired. Please calculate a new one.</p>
      </Message>
    );
  }
  const key = `${token} ${reopened.round}`;
  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:py-14">
      <h1 className="text-3xl font-extrabold sm:text-4xl">Your application</h1>
      <p className="mt-3 max-w-prose text-lg text-muted">
        We filled in what you told us for your quote. Check it and add the rest.
      </p>
      <div className="mt-8">
        {error && <LoadError title="Your quote could not be loaded" error={error} onRetry={refetch} />}
        {!error && !data && <p role="status">Loading your quote…</p>}
        {reopened.isChanged && (
          <p role="alert" className="mb-4 rounded-lg bg-amber-100 px-4 py-3 font-medium">
            This form was changed while you filled it in. Your answers are kept where possible. Check
            them and send the form again.
          </p>
        )}
        {data?.form && (
          <TemplateForm
            key={key}
            token={token}
            data={data}
            isAfterOrder={reopened.isAfterOrder}
            onReopen={reopen}
            onSent={setSent}
          />
        )}
        {data && !data.form && (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
            <ServiceForm key={key} token={token} data={data} onSent={setSent} />
            <QuoteSummary data={data} quote={data.quote}>
              <Link
                to={`${PATHS.LEGALIZATION}/${data.service.slug}`}
                className="mt-5 inline-block font-semibold underline"
              >
                Calculate another quote
              </Link>
            </QuoteSummary>
          </div>
        )}
      </div>
    </div>
  );
}
