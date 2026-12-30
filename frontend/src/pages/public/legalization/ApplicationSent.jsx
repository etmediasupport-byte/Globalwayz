import { CircleCheck, Printer } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../../components/ui/Button.jsx';
import { CopyButton } from '../../../components/ui/CopyButton.jsx';
import { DetailList } from '../../../components/ui/DetailList.jsx';
import { PATHS } from '../../../constants/paths.js';
import { formatDays } from '../../../utils/dates.js';
import { formatMoney } from '../../../utils/money.js';
import { orderRows } from './orderRows.js';

/**
 * Confirms an application. order: { data, quote } as they were sent. It is missing when the link is
 * opened again, because it no longer shows any details then.
 */
export function ApplicationSent({ reference, isEmailed = false, order }) {
  const title = useRef(null);
  useEffect(() => {
    title.current.focus({ preventScroll: true });
    window.scrollTo?.(0, 0);
  }, []);
  const quote = order?.quote;
  const speed = quote?.processingOptions.find(({ id }) => id === quote.processingOptionId);
  const next = [
    'Our team checks your details and documents.',
    quote && !quote.total
      ? 'We send you the price and tell you how to pay.'
      : 'We contact you about the payment and how to hand over your documents.',
    speed
      ? `Processing takes about ${formatDays(speed.daysMin, speed.daysMax)} once we have everything.`
      : 'We process your documents once we have everything.',
  ];
  return (
    <div className="mx-auto max-w-2xl px-5 py-12 sm:py-16">
      <CircleCheck aria-hidden="true" className="size-14 text-green-700" />
      <h1 ref={title} tabIndex={-1} className="mt-4 text-3xl font-extrabold outline-none sm:text-4xl">
        We have received your application
      </h1>
      <p className="mt-3 text-lg text-muted">
        {isEmailed ? 'We are sending you a confirmation by email.' : 'Keep your reference for when you contact us.'}
      </p>
      <div className="mt-7 rounded-xl border border-line bg-white p-5 sm:p-7">
        <p className="text-muted">Your application reference</p>
        <p role="status" className="mt-1 font-display text-3xl font-extrabold text-primary">
          {reference}
        </p>
        <div className="mt-4 flex flex-wrap gap-3 print:hidden">
          <CopyButton text={reference}>Copy reference</CopyButton>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer aria-hidden="true" className="size-5" />
            Print
          </Button>
        </div>
        {order && (
          <div className="mt-6 border-t border-line pt-3">
            <DetailList
              rows={[
                ...orderRows(order.data),
                speed && ['Estimated time', `${formatDays(speed.daysMin, speed.daysMax)} (${speed.name})`],
                ['Price', quote.total ? formatMoney(quote.total, quote.currency) : 'We will send it to you'],
              ].filter(Boolean)}
            />
          </div>
        )}
      </div>
      <h2 className="mt-8 text-xl font-bold">What happens next</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-6">
        {next.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ol>
      <p className="mt-3">
        <Link to={PATHS.TRACK} className="font-semibold text-primary underline">
          Follow your application
        </Link>{' '}
        with the email address you gave us.
      </p>
      <Link
        to={PATHS.LEGALIZATION}
        className="mt-8 inline-flex min-h-12 items-center rounded-lg bg-primary px-6 font-semibold text-white hover:bg-secondary print:hidden"
      >
        See all services
      </Link>
    </div>
  );
}
