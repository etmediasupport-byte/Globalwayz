import { Navigate, useSearchParams } from 'react-router-dom';
import { CaseList } from './cases/CaseList.jsx';
import { useWorkspace } from './cases/useWorkspace.js';

/** Finds the page of an application, which has its status, history and documents. */
export function Tracking() {
  const [searchParams] = useSearchParams();
  const { casePath } = useWorkspace();
  // Links made before applications had their own page.
  const id = searchParams.get('application');
  if (id) return <Navigate to={casePath('application', id)} replace />;
  return (
    <CaseList
      kind="application"
      title="Find an application"
      emptyText="Applications appear here once they are added."
    />
  );
}
