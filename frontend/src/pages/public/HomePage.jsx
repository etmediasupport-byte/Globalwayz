import { ApiStatus } from '../../components/common/ApiStatus.jsx';
import { PlaceholderPage } from '../../components/common/PlaceholderPage.jsx';

export default function HomePage() {
  return (
    <PlaceholderPage
      title="Globalwayz"
      description="Visa Application Management Platform. The public website will be built in a later phase."
    >
      <ApiStatus />
    </PlaceholderPage>
  );
}
