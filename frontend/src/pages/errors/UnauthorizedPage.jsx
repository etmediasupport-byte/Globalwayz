import { Link } from 'react-router-dom';
import { PlaceholderPage } from '../../components/common/PlaceholderPage.jsx';
import { PATHS } from '../../constants/paths.js';

export function UnauthorizedPage() {
  return (
    <PlaceholderPage title="Access denied" description="You do not have permission to view this page.">
      <Link to={PATHS.HOME} className="underline">
        Back to home
      </Link>
    </PlaceholderPage>
  );
}
