import { useSearchParams } from 'react-router-dom';
import { LoadError } from '../../../components/ui/LoadError.jsx';
import { ToggleButton } from '../../../components/ui/ToggleButton.jsx';
import { ResourceManager } from './ResourceManager.jsx';
import { LEGALIZATION_RESOURCES, optionsOf } from './resources.js';
import { useReferences } from './useLegalization.js';

const FIXED_GROUPS = ['visa-categories', 'processing-options', 'translations'];

/** Every option that customers choose from, one group at a time. */
export function MasterData() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { data, error, refetch } = useReferences();
  if (error) {
    return <LoadError title="The options could not be loaded" error={error} onRetry={refetch} />;
  }
  if (!data) return <p role="status">Loading…</p>;

  const lists = data.optionLists.filter(({ archivedAt }) => !archivedAt);
  const groups = [
    ...FIXED_GROUPS.map((name) => ({
      id: name,
      label: LEGALIZATION_RESOURCES[name].label,
      name,
      resource: LEGALIZATION_RESOURCES[name],
    })),
    ...lists.map((list) => ({
      id: list.id,
      label: list.name,
      name: 'options',
      resource: optionsOf(list),
      scope: { optionListId: list.id },
    })),
  ];
  const group = groups.find(({ id }) => id === searchParams.get('group')) ?? groups[0];
  return (
    <>
      <div role="group" aria-label="Option groups" className="mb-5 flex flex-wrap gap-2">
        {groups.map(({ id, label }) => (
          <ToggleButton
            key={id}
            isOn={id === group.id}
            onClick={() => setSearchParams({ tab: 'master-data', group: id })}
          >
            {label}
          </ToggleButton>
        ))}
      </div>
      <ResourceManager
        key={group.id}
        name={group.name}
        resource={group.resource}
        scope={group.scope}
      />
    </>
  );
}
