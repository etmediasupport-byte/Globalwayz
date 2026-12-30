import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { OwnCases } from '../../components/tracking/OwnCases.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { usePageMeta } from '../../hooks/usePageMeta.js';
import { stopTracking } from '../../services/trackingService.js';

const META = {
  title: 'Track your application | Globalwayz',
  description: 'Follow your quotation or application, and send documents we ask for.',
};

/** For people without an account. */
function StopTracking({ emails }) {
  const queryClient = useQueryClient();
  const stop = async () => {
    try {
      await stopTracking();
      await queryClient.resetQueries({ queryKey: ['tracking'] });
    } catch (error) {
      toast.error(error.message);
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="wrap-anywhere text-muted">Shown for {emails.join(' and ')}.</p>
      <Button variant="outline" onClick={stop}>
        Close and forget
      </Button>
    </div>
  );
}

export default function TrackPage() {
  usePageMeta(META);
  const { user } = useAuth();
  return (
    <div className="bg-mist">
      <div className="mx-auto max-w-6xl px-5 py-12 sm:py-16">
        <h1 className="mb-6 text-3xl font-extrabold tracking-tight sm:text-4xl">
          Track your application
        </h1>
        <OwnCases
          renderFooter={(emails) => user?.role !== 'CUSTOMER' && <StopTracking emails={emails} />}
        />
      </div>
    </div>
  );
}
