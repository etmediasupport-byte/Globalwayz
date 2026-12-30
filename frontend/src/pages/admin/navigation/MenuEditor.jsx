import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import { toast } from 'sonner';
import { ConfirmModal } from '../../../components/modals/ConfirmModal.jsx';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { IconButton } from '../../../components/ui/IconButton.jsx';
import { LoadError } from '../../../components/ui/LoadError.jsx';
import { Panel } from '../../../components/ui/Panel.jsx';
import { getSavedMenu, saveMenu } from '../../../services/navigationService.js';
import { SortableList } from '../legalization/pageEditor/SortableList.jsx';
import { useRefresh } from '../legalization/useLegalization.js';
import { ItemSettings } from './ItemSettings.jsx';
import { MenuPreview } from './MenuPreview.jsx';
import {
  addItem,
  canAddInside,
  changeItem,
  findItem,
  flatten,
  moveItem,
  newItem,
  problemsById,
  removeItem,
  reorder,
  typeOf,
} from './menuTree.js';
import { useMenuPreview } from './useMenuPreview.js';
import { useMenuRecords } from './useMenuRecords.js';

const MENU_KEY = ['navigation-admin', 'menu'];
const AREAS = [
  { placement: 'MAIN', title: 'Main menu', hint: 'Beside the logo.' },
  { placement: 'TOP_BAR', title: 'Top bar', hint: 'Single links in the slim bar above it.' },
];

/** One level of the menu. Every row holds the list of what is inside it. */
function ItemList({ items, label, list, tree }) {
  const { selectedId, problems, hiddenIds, nameOf, actions, all } = tree;
  return (
    <SortableList
      items={items}
      label={label}
      nameOf={nameOf}
      onMove={(from, to) => actions.reorder(list, from, to)}
      className="space-y-2"
      rowClassName={() => 'rounded-lg bg-white'}
    >
      {(item, index, handle) => {
        const name = nameOf(item);
        return (
          <>
            <div
              className={`flex items-center gap-1 rounded-lg border py-0.5 pr-1 ${
                item.id === selectedId ? 'border-primary bg-mist' : 'border-line'
              } ${problems[item.id] ? 'border-red-700' : ''}`}
            >
              {handle}
              <button
                type="button"
                aria-pressed={item.id === selectedId}
                onClick={() => actions.select(item.id)}
                className="min-h-11 min-w-0 flex-1 text-left"
              >
                <span className={`block break-words ${item.isVisible ? 'font-semibold' : 'text-muted'}`}>
                  {name}
                </span>
                <span className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
                  {typeOf(item).name}
                  {!item.isVisible && <Badge tone="quiet">Hidden</Badge>}
                  {item.isVisible && hiddenIds.includes(item.id) && (
                    <Badge tone="waiting">Nothing to show yet</Badge>
                  )}
                </span>
              </button>
              <IconButton
                icon={item.isVisible ? Eye : EyeOff}
                label={item.isVisible ? `Hide ${name}` : `Show ${name}`}
                onClick={() => actions.change(item.id, { isVisible: !item.isVisible })}
              />
              {item.placement === 'MAIN' && canAddInside(all, item.id) && (
                <IconButton
                  icon={Plus}
                  label={`Add an item inside ${name}`}
                  onClick={() => actions.add({ parentId: item.id })}
                />
              )}
              <IconButton
                icon={Trash2}
                label={`Remove ${name}`}
                onClick={() => actions.remove(item)}
              />
            </div>
            {item.children.length > 0 && (
              <div className="mt-2 ml-5 border-l-2 border-line pl-3">
                <ItemList
                  items={item.children}
                  label={`Inside ${name}`}
                  list={{ parentId: item.id }}
                  tree={tree}
                />
              </div>
            )}
          </>
        );
      }}
    </SortableList>
  );
}

function Editor({ saved, records, onReload }) {
  const queryClient = useQueryClient();
  const refresh = useRefresh();
  const [base, setBase] = useState(saved);
  const [items, setItems] = useState(saved.items);
  const [selectedId, setSelectedId] = useState(null);
  const [problems, setProblems] = useState({});
  const [dialog, setDialog] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isConflict, setIsConflict] = useState(false);
  const preview = useMenuPreview(items);
  const isChanged = items !== base.items;
  const blocker = useBlocker(isChanged);

  useEffect(() => {
    if (!isChanged) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isChanged]);

  const nameOf = (item) => {
    const list = records[typeOf(item).record] ?? [];
    const record = list.find(({ id }) => id === item.recordId);
    return item.label || record?.navLabel || record?.name || 'New item';
  };
  const drop = (item) => {
    const removed = new Set(flatten([item]).map(({ id }) => id));
    setItems(removeItem(items, item.id));
    if (removed.has(selectedId)) setSelectedId(null);
    setDialog(null);
  };
  const actions = {
    select: setSelectedId,
    reorder: (list, from, to) => setItems(reorder(items, list, from, to)),
    change: (id, change) => {
      setItems(changeItem(items, id, change));
      setProblems((current) => ({ ...current, [id]: undefined }));
    },
    add: ({ parentId, placement }) => {
      const item = newItem(placement);
      setItems(addItem(items, item, parentId));
      setSelectedId(item.id);
    },
    remove: (item) => (item.children.length > 0 ? setDialog({ remove: item }) : drop(item)),
  };

  const save = async () => {
    setIsSaving(true);
    try {
      const next = await saveMenu({ items, version: base.version });
      queryClient.setQueryData(MENU_KEY, next);
      setBase(next);
      // Unless something was changed while it was being saved.
      setItems((current) => (current === items ? next.items : current));
      setProblems({});
      toast.success('The menus on the website are updated');
      await refresh();
    } catch (error) {
      if (error.code === 'CONFLICT') setIsConflict(true);
      else if (error.details) {
        const found = problemsById(items, error.details);
        setProblems(found);
        setSelectedId(Object.keys(found).find((id) => id !== 'menu') ?? selectedId);
        toast.error(found.menu ? Object.values(found.menu)[0] : 'Complete what is marked in red');
      } else toast.error(error.message);
    } finally {
      setIsSaving(false);
    }
  };

  const selected = findItem(items, selectedId);
  const tree = {
    all: items,
    selectedId,
    problems,
    hiddenIds: preview.data?.hiddenIds ?? [],
    nameOf,
    actions,
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <p role="status" className="mr-auto text-muted">
          {isChanged ? 'Changes not saved yet. Visitors still see the old menus.' : 'Saved'}
        </p>
        <Button variant="outline" className="bg-white" onClick={() => setDialog({ restore: true })}>
          <RotateCcw aria-hidden="true" className="size-5" />
          Restore the standard menus
        </Button>
        <Button disabled={!isChanged || isSaving || isConflict} onClick={save}>
          <Save aria-hidden="true" className="size-5" />
          {isSaving ? 'Saving…' : 'Save'}
        </Button>
      </div>

      {isConflict && (
        <div role="alert" className="rounded-xl border border-red-700 bg-red-50 p-4">
          <p className="font-bold">The menus were changed in another window or by someone else.</p>
          <p className="mt-1">Your changes were not saved. Open the other version to continue.</p>
          <Button className="mt-3" onClick={onReload}>
            Open the other version
          </Button>
        </div>
      )}

      <MenuPreview preview={preview} />

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-5">
          {AREAS.map(({ placement, title, hint }) => {
            const list = items.filter((item) => item.placement === placement);
            return (
              <Panel
                key={placement}
                title={title}
                action={
                  <Button variant="outline" onClick={() => actions.add({ placement })}>
                    <Plus aria-hidden="true" className="size-5" />
                    Add
                  </Button>
                }
              >
                <p className="-mt-3 mb-4 text-muted">{hint}</p>
                <ItemList items={list} label={title} list={{ placement }} tree={tree} />
                {list.length === 0 && <p className="text-muted">Nothing here yet.</p>}
              </Panel>
            );
          })}
        </div>
        <div className="min-w-0 xl:sticky xl:top-20 xl:max-h-[calc(100dvh-6rem)] xl:overflow-y-auto">
          <Panel title={selected ? nameOf(selected) : 'Settings'}>
            {selected ? (
              <ItemSettings
                key={selected.id}
                items={items}
                item={selected}
                records={records}
                nameOf={nameOf}
                problems={problems[selected.id]}
                onChange={(change) => actions.change(selected.id, change)}
                onMove={(target) => setItems(moveItem(items, selected.id, target))}
              />
            ) : (
              <p className="text-muted">Choose an item in the list to change it.</p>
            )}
          </Panel>
        </div>
      </div>

      {dialog?.remove && (
        <ConfirmModal
          title={`Remove ${nameOf(dialog.remove)}?`}
          confirmLabel="Remove"
          onConfirm={() => drop(dialog.remove)}
          onClose={() => setDialog(null)}
        >
          Everything inside it is removed from the menu too. The pages themselves stay.
        </ConfirmModal>
      )}
      {dialog?.restore && (
        <ConfirmModal
          title="Restore the standard menus?"
          confirmLabel="Restore"
          onConfirm={() => {
            setItems([...base.defaultItems]);
            setSelectedId(null);
            setProblems({});
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
        >
          Your own items are replaced here. Visitors see the change after you save.
        </ConfirmModal>
      )}
      {blocker.state === 'blocked' && (
        <ConfirmModal
          title="Leave without saving?"
          confirmLabel="Leave"
          onConfirm={() => blocker.proceed()}
          onClose={() => blocker.reset()}
        >
          Your changes to the menus are lost.
        </ConfirmModal>
      )}
    </div>
  );
}

export function MenuEditor() {
  const menu = useQuery({
    queryKey: MENU_KEY,
    queryFn: getSavedMenu,
    // The editor starts from this once. Loading it again must not undo what was changed.
    staleTime: Infinity,
    gcTime: 0,
  });
  const records = useMenuRecords();
  const [round, setRound] = useState(0);
  const failed = [menu, records].find(({ error, data }) => error && !data);
  if (failed) {
    return (
      <LoadError title="The menus could not be loaded" error={failed.error} onRetry={failed.refetch} />
    );
  }
  if (!menu.data || !records.data) return <p role="status">Loading…</p>;
  return (
    <Editor
      key={round}
      saved={menu.data}
      records={records.data}
      onReload={async () => {
        await menu.refetch();
        setRound(round + 1);
      }}
    />
  );
}
