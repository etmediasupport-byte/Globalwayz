import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PATHS } from '../../constants/paths.js';
import { continueQuote, openOwn, writeMessage } from '../../services/trackingService.js';
import { formatDate, formatDateTime } from '../../utils/dates.js';
import { issuedIn } from '../../utils/places.js';
import { Field } from '../forms/Field.jsx';
import { PriceBreakdown } from '../legalization/PriceBreakdown.jsx';
import { Button } from '../ui/Button.jsx';
import { DetailList } from '../ui/DetailList.jsx';
import { LoadError } from '../ui/LoadError.jsx';
import { Panel } from '../ui/Panel.jsx';
import { DocumentRequests } from './DocumentRequests.jsx';
import { StatusText } from './StatusText.jsx';
import { Timeline } from './Timeline.jsx';

function translationOf({ translationOption, translationPages: pages }) {
  if (!translationOption) return 'Not needed';
  return `${translationOption}, ${pages} ${pages === 1 ? 'page' : 'pages'}`;
}

function Details({ item }) {
  const isApplication = item.kind === 'application';
  return (
    <DetailList
      rows={[
        ['Name', item.customer],
        ['Service', item.service],
        ['Issued in', issuedIn(item)],
        ['Used in', item.country],
        ['Visa category', item.visaCategory],
        ['Documents', item.documentCount],
        ['Processing type', item.processingOption],
        ['Translation', translationOf(item)],
        ...(isApplication ? [['Deliver to', item.deliverTo]] : []),
        ...(item.message ? [['Your question', item.message]] : []),
        ...(item.files.length > 0
          ? [['Documents we have', item.files.map(({ name }) => name).join('\n')]]
          : []),
        ['Sent', formatDateTime(item.createdAt)],
      ]}
    />
  );
}

/** Goes on with a quote in the application form. */
function Continue({ item }) {
  const navigate = useNavigate();
  const link = useMutation({
    mutationFn: () => continueQuote(item.id),
    onSuccess: (token) => navigate(`${PATHS.APPLY}#${token}`),
  });
  return (
    <>
      <Button disabled={link.isPending} onClick={() => link.mutate()} className="mt-5">
        Continue with your application
      </Button>
      <p className="mt-2 text-sm text-muted">This quote is valid until {formatDate(item.expiresAt)}.</p>
      {link.error && (
        <p role="alert" className="mt-2 font-medium text-red-700">
          {link.error.message}
        </p>
      )}
    </>
  );
}

function MessageForm({ item, onSent }) {
  const [text, setText] = useState('');
  const send = useMutation({
    mutationFn: () => writeMessage(item.kind, item.id, text),
    onSuccess: (changed) => {
      setText('');
      onSent(changed);
    },
  });
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        send.mutate();
      }}
      className="space-y-4"
    >
      <Field
        label="Your message"
        kind="textarea"
        rows={4}
        maxLength={3000}
        value={text}
        error={send.error?.message}
        onChange={setText}
      />
      <Button type="submit" disabled={send.isPending || !text.trim()}>
        {send.isPending ? 'Please wait…' : 'Send message'}
      </Button>
      {send.isSuccess && !text && <p role="status">We received your message.</p>}
    </form>
  );
}

/** One quotation, enquiry or application of the customer. */
export function OwnCase({ kind, id, onBack }) {
  const queryClient = useQueryClient();
  const queryKey = ['tracking', kind, id];
  const { data: item, error, refetch } = useQuery({
    queryKey,
    queryFn: ({ signal }) => openOwn(kind, id, { signal }),
    retry: false,
  });
  const show = (changed) => {
    queryClient.setQueryData(queryKey, changed);
    queryClient.invalidateQueries({ queryKey: ['tracking', 'list'] });
  };
  return (
    <>
      <button
        type="button"
        onClick={onBack}
        className="mb-4 inline-flex min-h-11 items-center gap-2 font-semibold text-primary hover:underline"
      >
        <ArrowLeft aria-hidden="true" className="size-5" />
        Back to the list
      </button>
      {error && <LoadError title="This could not be opened" error={error} onRetry={refetch} />}
      {!item && !error && <p role="status">Loading…</p>}
      {item && (
        <>
          <div className="mb-5 rounded-xl border border-line bg-white p-5 sm:p-6">
            <h2 className="text-2xl font-extrabold text-primary">{item.reference}</h2>
            <div className="mt-2">
              <StatusText status={item.status} />
            </div>
            {item.canContinue && <Continue item={item} />}
          </div>
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
            <div className="min-w-0 space-y-5">
              {item.requests.length > 0 && (
                <Panel title="Documents we need">
                  <DocumentRequests item={item} onChanged={show} />
                </Panel>
              )}
              <Panel title="Timeline">
                <Timeline events={item.events} />
              </Panel>
              {item.canWrite && (
                <Panel title="Write to us">
                  <MessageForm item={item} onSent={show} />
                </Panel>
              )}
            </div>
            <div className="min-w-0 space-y-5">
              <Panel title="Price">
                {item.quote ? (
                  <PriceBreakdown quote={item.quote} />
                ) : (
                  <p className="text-muted">We will send you a price.</p>
                )}
              </Panel>
              <Panel title="Details">
                <Details item={item} />
              </Panel>
            </div>
          </div>
        </>
      )}
    </>
  );
}
