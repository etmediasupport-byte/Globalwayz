import { Link } from 'react-router-dom';
import { Panel } from '../../../components/ui/Panel.jsx';
import { ROLES } from '../../../constants/roles.js';
import { formatNumber, formatRupees } from './format.js';

function Row({ label, value }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-line py-3.5 first:border-t-0 first:pt-0 last:pb-0">
      <dt className="text-muted">{label}</dt>
      <dd className="font-display text-2xl font-bold">{value}</dd>
    </div>
  );
}

export function MonthPanel({ thisMonth }) {
  return (
    <Panel title="This month">
      <dl>
        <Row label="Applications received" value={formatNumber(thisMonth.received)} />
        <Row label="Visas approved" value={formatNumber(thisMonth.approved)} />
        <Row label="Payments collected" value={formatRupees(thisMonth.collected)} />
      </dl>
    </Panel>
  );
}

const ACCOUNTS = [
  { role: ROLES.CUSTOMER, label: 'Customers', to: 'customers' },
  { role: ROLES.TRAVEL_PARTNER, label: 'Travel partners', to: 'partners' },
  { role: ROLES.STAFF, label: 'Staff', to: 'staff' },
  { role: ROLES.SUPER_ADMIN, label: 'Super admins' },
];

export function AccountsPanel({ accounts }) {
  return (
    <Panel title="Active accounts">
      <dl>
        {ACCOUNTS.map(({ role, label, to }) => (
          <Row
            key={role}
            label={
              to ? (
                <Link to={to} className="hover:text-primary hover:underline">
                  {label}
                </Link>
              ) : (
                label
              )
            }
            value={formatNumber(accounts[role])}
          />
        ))}
      </dl>
    </Panel>
  );
}
