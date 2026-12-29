import { useParams, useSearchParams } from 'react-router-dom';
import { LEGALIZATION_PAGES } from '../../../constants/legalizationPages.js';
import { NotFoundPage } from '../../errors/NotFoundPage.jsx';
import { Applications } from './Applications.jsx';
import { Calculator } from './Calculator.jsx';
import { EmailNotice } from './EmailNotice.jsx';
import { Enquiries } from './Enquiries.jsx';
import { FormPreview } from './FormPreview.jsx';
import { Overview } from './Overview.jsx';
import { ResourceManager } from './ResourceManager.jsx';
import { LEGALIZATION_RESOURCES } from './resources.js';
import { ServiceEditor } from './ServiceEditor.jsx';
import { Tracking } from './Tracking.jsx';

const VIEWS = {
  overview: { component: Overview },
  calculator: { label: 'Cost calculator', component: Calculator },
  preview: { label: 'Preview', component: FormPreview },
  applications: { label: 'Applications', component: Applications },
  enquiries: { label: 'Enquiries', component: Enquiries },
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
            <button
              key={item}
              type="button"
              aria-pressed={item === tab}
              onClick={() => setSearchParams({ tab: item })}
              className="min-h-11 rounded-lg border border-line bg-white px-4 font-medium transition-colors hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-white"
            >
              {(VIEWS[item] ?? LEGALIZATION_RESOURCES[item]).label}
            </button>
          ))}
        </div>
      )}
      <TabContent key={tab} tab={tab} />
    </>
  );
}
