import { useQuery } from '@tanstack/react-query';
import { DailyBarChart } from '../../components/charts/DailyBarChart.jsx';
import { LoadError } from '../../components/ui/LoadError.jsx';
import { EmptyState, Panel } from '../../components/ui/Panel.jsx';
import { getAdminOverview } from '../../services/analyticsService.js';
import { AttentionPanel } from './dashboard/AttentionPanel.jsx';
import { formatShortDate, formatToday } from './dashboard/format.js';
import { PipelinePanel } from './dashboard/PipelinePanel.jsx';
import { RecentApplicationsPanel } from './dashboard/RecentApplicationsPanel.jsx';
import { StatisticsPanel } from './legalization/StatisticsPanel.jsx';
import { AccountsPanel, MonthPanel } from './dashboard/SummaryPanels.jsx';

const applicationUnit = (count) => (count === 1 ? 'application' : 'applications');

function Overview({ overview }) {
  return (
    <div className="space-y-5">
      <AttentionPanel attention={overview.attention} />
      <PipelinePanel pipeline={overview.pipeline} />
      <StatisticsPanel title="Apostille and attestation" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Panel title="Visa applications received, last 30 days" className="lg:col-span-2">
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
        <LoadError title="The dashboard could not be loaded" error={error} onRetry={refetch} />
      )}
      {data && <Overview overview={data} />}
    </>
  );
}
