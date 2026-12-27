import { Link } from 'react-router-dom';
import { PlaceholderPage } from '../../components/common/PlaceholderPage.jsx';
import { PATHS } from '../../constants/paths.js';

export function ErrorPage() {
  return (
    <PlaceholderPage title="Something went wrong" description="Please reload the page or try again later.">
      <Link to={PATHS.HOME} className="underline">
        Back to home
      </Link>
    </PlaceholderPage>
  );
}
