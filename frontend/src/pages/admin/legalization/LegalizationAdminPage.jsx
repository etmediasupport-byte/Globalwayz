import { lazy, Suspense } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { LoadingScreen } from '../../../components/common/LoadingScreen.jsx';
import { ToggleButton } from '../../../components/ui/ToggleButton.jsx';
import { LEGALIZATION_PAGES } from '../../../constants/legalizationPages.js';
import { NotFoundPage } from '../../errors/NotFoundPage.jsx';
import { Applications } from './Applications.jsx';
import { AuditTrail } from './cases/AuditTrail.jsx';
import { CasePage } from './cases/CasePage.jsx';
import { CombinationEditor } from './CombinationEditor.jsx';
import { EmailNotice } from './EmailNotice.jsx';
import { Enquiries } from './Enquiries.jsx';
import { FormEditor } from './formBuilder/FormEditor.jsx';
import { FormList } from './formBuilder/FormList.jsx';
import { FormPreview } from './FormPreview.jsx';
import { MasterData } from './MasterData.jsx';
import { Overview } from './Overview.jsx';
import { PageList } from './pageEditor/PageList.jsx';
import { PriceSimulator } from './PriceSimulator.jsx';
import { ResourceManager } from './ResourceManager.jsx';
import { LEGALIZATION_RESOURCES } from './resources.js';
import { ServiceEditor } from './ServiceEditor.jsx';
import { Tracking } from './Tracking.jsx';

// The editor is large, so it is loaded only when a page is opened.
const PageEditor = lazy(() => import('./pageEditor/PageEditor.jsx'));

const VIEWS = {
  pages: { label: 'Pages', component: PageList },
  overview: { component: Overview },
  simulator: { label: 'Pricing simulator', component: PriceSimulator },
  'master-data': { label: 'Options', component: MasterData },
  forms: { label: 'Forms', component: FormList },
  preview: { label: 'Preview of fields', component: FormPreview },
  applications: { label: 'Applications', component: Applications },
  enquiries: { label: 'Enquiries', component: Enquiries },
  audit: { label: 'Audit trail', component: AuditTrail },
  tracking: { component: Tracking },
};

function TabContent({ tab }) {
  const View = VIEWS[tab]?.component;
  if (View) return <View />;
  return (
    <>
      {tab === 'notifications' && <EmailNotice />}
      <ResourceManager name={tab} resource={LEGALIZATION_RESOURCES[tab]} />
    </>
  );
}

export default function LegalizationAdminPage() {
  const { page: path = '', itemId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const page = LEGALIZATION_PAGES.find((item) => item.path === path);
  if (itemId && path === 'services') return <ServiceEditor key={itemId} id={itemId} />;
  if (itemId && path === 'service-mapping') return <CombinationEditor key={itemId} id={itemId} />;
  if (itemId && path === 'form-builder') return <FormEditor key={itemId} id={itemId} />;
  if (itemId && path === 'applications') {
    return <CasePage key={itemId} kind="application" id={itemId} />;
  }
  if (itemId && path === 'enquiries') return <CasePage key={itemId} kind="enquiry" id={itemId} />;
  if (path === 'page-editor' && !itemId) {
    return (
      <Suspense fallback={<LoadingScreen />}>
        <PageEditor />
      </Suspense>
    );
  }
  if (!page || itemId) return <NotFoundPage />;

  const requested = searchParams.get('tab');
  const tab = page.tabs.includes(requested) ? requested : page.tabs[0];

  return (
    <>
      <p className="font-medium text-muted">Apostille Management</p>
      <h1 className="mt-1 mb-6 text-3xl font-extrabold tracking-tight text-primary">
        {page.label}
      </h1>
      {page.tabs.length > 1 && (
        <div className="mb-5 flex flex-wrap gap-2">
          {page.tabs.map((item) => (
            <ToggleButton key={item} isOn={item === tab} onClick={() => setSearchParams({ tab: item })}>
              {(VIEWS[item] ?? LEGALIZATION_RESOURCES[item]).label}
            </ToggleButton>
          ))}
        </div>
      )}
      <TabContent key={tab} tab={tab} />
    </>
  );
}
