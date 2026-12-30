import { useSearchParams } from 'react-router-dom';
import { ToggleButton } from '../../../components/ui/ToggleButton.jsx';
import { MenuEditor } from './MenuEditor.jsx';
import { MenuRecords } from './MenuRecords.jsx';

const TABS = {
  menu: { label: 'Menus', component: MenuEditor },
  records: { label: 'Services and places in the menus', component: MenuRecords },
};

export default function NavigationPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('tab');
  const tab = Object.hasOwn(TABS, requested ?? '') ? requested : 'menu';
  const View = TABS[tab].component;
  return (
    <>
      <h1 className="mt-1 mb-6 text-3xl font-extrabold tracking-tight text-primary">
        Navigation Management
      </h1>
      <div className="mb-5 flex flex-wrap gap-2">
        {Object.entries(TABS).map(([key, { label }]) => (
          <ToggleButton key={key} isOn={key === tab} onClick={() => setSearchParams({ tab: key })}>
            {label}
          </ToggleButton>
        ))}
      </div>
      <View />
    </>
  );
}
