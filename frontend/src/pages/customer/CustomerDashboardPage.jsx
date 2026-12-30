import { OwnCases } from '../../components/tracking/OwnCases.jsx';
import { ButtonLink } from '../../components/ui/ButtonLink.jsx';
import { PATHS } from '../../constants/paths.js';

export default function CustomerDashboardPage() {
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-extrabold tracking-tight text-primary">
          Your quotations and applications
        </h1>
        <ButtonLink to={PATHS.APPLY}>Get a new quote</ButtonLink>
      </div>
      <OwnCases />
    </>
  );
}
