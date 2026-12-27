import { Link } from 'react-router-dom';
import { PlaceholderPage } from '../../components/common/PlaceholderPage.jsx';
import { PATHS } from '../../constants/paths.js';

export function NotFoundPage() {
  return (
    <PlaceholderPage title="Page not found" description="The page you are looking for does not exist.">
      <Link to={PATHS.HOME} className="underline">
        Back to home
      </Link>
    </PlaceholderPage>
  );
}
