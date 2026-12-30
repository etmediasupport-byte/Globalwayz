import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { listOwn, startTracking } from '../../services/trackingService.js';
import { formatDate } from '../../utils/dates.js';
import { formatMoney } from '../../utils/money.js';
import { LoadError } from '../ui/LoadError.jsx';
import { EmptyState, Panel } from '../ui/Panel.jsx';
import { EmailCodeForm } from './EmailCodeForm.jsx';
import { OwnCase } from './OwnCase.jsx';
import { StatusText } from './StatusText.jsx';

const KINDS = ['application', 'enquiry'];
const TITLES = { quotes: 'Quotations', applications: 'Applications', questions: 'Questions' };
const groupOf = ({ kind, isQuote }) =>
  kind === 'application' ? 'applications' : isQuote ? 'quotes' : 'questions';

function Row({ item }) {
  const { kind, id, reference, service, country, status, total, currency, createdAt } = item;
  return (
    <li className="py-4 first:pt-0 last:pb-0 sm:flex sm:items-start sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <Link to={`?${kind}=${id}`} className="font-semibold text-primary underline">
          {reference}
        </Link>
        <p className="wrap-anywhere">
          {[service, country && `for ${country}`].filter(Boolean).join(' ') || 'Your question'}
        </p>
        <p className="text-sm text-muted">
          Sent on {formatDate(createdAt)}
          {total !== null && `, ${formatMoney(total, currency)}`}
        </p>
      </div>
      <div className="mt-2 shrink-0 sm:mt-0 sm:max-w-72 sm:text-right">
        <StatusText status={status} />
      </div>
    </li>
  );
}

/**
 * The quotations and applications of whoever has proven to own an email address. Without that, it
 * asks for a code first. renderFooter(emails) adds something below the list.
 */
export function OwnCases({ renderFooter }) {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['tracking', 'list'],
    queryFn: ({ signal }) => listOwn({ signal }),
  });

  if (error) return <LoadError title="This could not be loaded" error={error} onRetry={refetch} />;
  if (isPending) return <p role="status">Loading…</p>;
  if (data.emails.length === 0) {
    return (
      <Panel title="Is this you?" className="max-w-xl">
        <p className="mb-5 text-muted">
          To keep your details private, we send a code to the email address you gave us. A reference
          number alone is not enough.
        </p>
        <EmailCodeForm
          submitLabel="Show my applications"
          onCode={async (values) => {
            await startTracking(values);
            await queryClient.invalidateQueries({ queryKey: ['tracking'] });
          }}
        />
      </Panel>
    );
  }

  const kind = KINDS.find((name) => searchParams.get(name));
  if (kind) {
    const id = searchParams.get(kind);
    return <OwnCase key={id} kind={kind} id={id} onBack={() => setSearchParams({})} />;
  }
  const groups = Object.groupBy(data.items, groupOf);
  return (
    <div className="space-y-5">
      {data.items.length === 0 && (
        <Panel title="Applications">
          <EmptyState title="Nothing here yet">
            We found no quotations or applications for {data.emails.join(' or ')}.
          </EmptyState>
        </Panel>
      )}
      {['applications', 'quotes', 'questions']
        .filter((group) => groups[group])
        .map((group) => (
          <Panel key={group} title={TITLES[group]}>
            <ul className="divide-y divide-line">
              {groups[group].map((item) => (
                <Row key={item.id} item={item} />
              ))}
            </ul>
          </Panel>
        ))}
      {renderFooter?.(data.emails)}
    </div>
  );
}
