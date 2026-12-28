import { useQuery } from '@tanstack/react-query';
import { DailyBarChart } from '../../components/charts/DailyBarChart.jsx';
import { EmptyState, Panel } from '../../components/ui/Panel.jsx';
import { getAdminOverview } from '../../services/analyticsService.js';
import { AttentionPanel } from './dashboard/AttentionPanel.jsx';
import { formatShortDate, formatToday } from './dashboard/format.js';
import { PipelinePanel } from './dashboard/PipelinePanel.jsx';
import { RecentApplicationsPanel } from './dashboard/RecentApplicationsPanel.jsx';
import { AccountsPanel, MonthPanel } from './dashboard/SummaryPanels.jsx';

const applicationUnit = (count) => (count === 1 ? 'application' : 'applications');

function Overview({ overview }) {
  return (
    <div className="space-y-5">
      <AttentionPanel attention={overview.attention} />
      <PipelinePanel pipeline={overview.pipeline} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Panel title="Applications received, last 30 days" className="lg:col-span-2">
          {overview.dailyApplications.length === 0 ? (
            <EmptyState title="No activity to chart yet">
              Daily totals will build up here once applications start coming in.
            </EmptyState>
          ) : (
            <DailyBarChart
              data={overview.dailyApplications}
              formatDate={formatShortDate}
              unit={applicationUnit}
              caption="Applications received per day over the last 30 days"
            />
          )}
        </Panel>
        <MonthPanel thisMonth={overview.thisMonth} />
        <RecentApplicationsPanel applications={overview.recentApplications} />
        <AccountsPanel accounts={overview.accounts} />
      </div>
    </div>
  );
}

function LoadingOverview() {
  return (
    <div role="status" aria-label="Loading dashboard" className="animate-pulse space-y-5">
      <div className="h-48 rounded-xl bg-line" />
      <div className="h-44 rounded-xl bg-white" />
      <div className="h-72 rounded-xl bg-white" />
    </div>
  );
}

export default function AdminDashboardPage() {
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: getAdminOverview,
  });

  return (
    <>
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h1 className="text-3xl font-extrabold tracking-tight text-primary">
          Super Admin Dashboard
        </h1>
        <p className="text-muted">{formatToday()}</p>
      </div>

      {isPending && <LoadingOverview />}
      {error && (
        <div role="alert" className="rounded-xl border border-line bg-white p-8 text-center">
          <p className="font-semibold">The dashboard could not be loaded</p>
          <p className="mt-1.5 text-muted">{error.message}</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-5 min-h-11 rounded-lg bg-primary px-6 font-semibold text-white hover:bg-secondary"
          >
            Try again
          </button>
        </div>
      )}
      {data && <Overview overview={data} />}
    </>
  );
}
