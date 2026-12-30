import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CopyPlus,
  ExternalLink,
  Eye,
  Globe,
  GlobeLock,
  History,
  Save,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ConfirmModal } from '../../../../components/modals/ConfirmModal.jsx';
import { Badge } from '../../../../components/ui/Badge.jsx';
import { Button } from '../../../../components/ui/Button.jsx';
import { LoadError } from '../../../../components/ui/LoadError.jsx';
import { PATHS } from '../../../../constants/paths.js';
import {
  getPage,
  getPageDocument,
  savePage,
  unpublishPage,
} from '../../../../services/cmsService.js';
import { formatDateTime } from '../../../../utils/dates.js';
import { isTemplate, pageEditorPath, pagePreviewPath, targetIn } from '../../../../utils/pageTarget.js';
import { LEGALIZATION_KEY } from '../useLegalization.js';
import { AddSectionDialog } from './AddSectionDialog.jsx';
import { CopyDialog } from './CopyDialog.jsx';
import { createDraftSaver } from './draftSaver.js';
import { HistoryDialog } from './HistoryDialog.jsx';
import { PreviewDialog } from './PreviewDialog.jsx';
import { SectionForm } from './SectionForm.jsx';
import { SectionList } from './SectionList.jsx';
import {
  change,
  duplicate,
  insertAt,
  linkSuggestions,
  move,
  nameOf,
  newSection,
} from './sectionList.js';

const LIST_PATH = `${PATHS.ADMIN}/legalization/page-content`;

const SAVE_TEXT = {
  unsaved: 'Changes not saved yet',
  saving: 'Saving…',
  failed: 'Not saved',
  conflict: 'Not saved',
};

// One message at a time, however often saving is tried again.
const showError = (message) => toast.error(message, { id: 'page-editor-error' });
/** The question may be out of sight in a long page. */
const bringIntoView = (element) => element?.scrollIntoView?.({ block: 'center' });

/** Whether customers see the page, in words. */
function visibility({ page, isReachable, path, target }) {
  if (isTemplate(target)) {
    return page?.isPublished
      ? 'Shown on every page that has none of its own. The preview uses one of them as an example.'
      : 'Check these texts and publish them. Until then, customers see only the content managed elsewhere, in the standard order.';
  }
  if (!page?.isPublished) return 'Customers cannot see these sections yet.';
  if (!path) return 'Shown on pages for this issuing place that have no closer page of their own.';
  if (!isReachable) {
    return 'The page is published, but its address is not open to customers. Check that the service, its combination and its places are published and active.';
  }
  return null;
}

function Workspace({ target, initial, onReload }) {
  const { title, path, isReachable, inherited } = initial;
  const queryClient = useQueryClient();
  const [state, setState] = useState({ status: 'saved', page: initial.page, error: null });
  const [dialog, setDialog] = useState(null); // add | copy | history | preview | unpublish
  const [draft, setDraft] = useState(initial.page?.document ?? initial.standard);
  const { sections } = draft;
  const [selectedId, setSelectedId] = useState(sections[0]?.id);
  // Goes up when the whole page is replaced, because a text editor reads its text only once.
  const [edition, setEdition] = useState(0);
  // What the saver sends. It must not wait for the next render.
  const latest = useRef(draft);
  const form = useRef(null);
  const [isBusy, setIsBusy] = useState(false);
  const { status, page, error } = state;
  const close = () => setDialog(null);

  const [saver] = useState(() =>
    createDraftSaver({
      send: (values) => savePage({ ...values, target }),
      version: initial.page?.version ?? 0,
      onChange: (change) => {
        setState((current) => ({ ...current, error: null, ...change }));
        if (change.status === 'failed') showError(`Not saved: ${change.error.message}`);
      },
    }),
  );

  useEffect(() => saver.connect(() => latest.current), [saver]);
  useEffect(
    () => () => {
      saver.close().catch((closeError) => toast.error(`The page was not saved: ${closeError.message}`));
      queryClient.invalidateQueries({ queryKey: ['cms', 'pages'] });
    },
    [saver, queryClient],
  );

  const isSaved = status === 'saved';
  useEffect(() => {
    if (isSaved) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isSaved]);

  /** Runs one action at a time, and reports a failure. */
  const run = async (action, message) => {
    setIsBusy(true);
    try {
      await action();
      if (message) toast.success(message);
    } catch (actionError) {
      showError(actionError.message);
    } finally {
      setIsBusy(false);
    }
  };

  const show = (next) => {
    latest.current = next;
    setDraft(next);
    saver.touch();
  };
  /** update gets the newest sections and returns the changed ones. */
  const changeSections = (update) =>
    show({ ...latest.current, sections: update(latest.current.sections) });
  const restoreSection = (index, section) => {
    changeSections((list) => insertAt(list, index, section));
    setSelectedId(section.id);
  };
  const actions = {
    add: () => setDialog('add'),
    select: (id) => {
      setSelectedId(id);
      // On a narrow screen the settings are below the list.
      if (window.matchMedia?.('(width < 64rem)').matches) {
        requestAnimationFrame(() => form.current?.scrollIntoView?.({ behavior: 'smooth' }));
      }
    },
    setVisible: (id, isVisible) => changeSections((list) => change(list, id, { isVisible })),
    move: (from, to) => changeSections((list) => move(list, from, to)),
    duplicate: (id) => {
      changeSections((list) => duplicate(list, id));
      const { sections: list } = latest.current;
      setSelectedId(list[list.findIndex((section) => section.id === id) + 1].id);
    },
    remove: (id) => {
      const { sections: list } = latest.current;
      const index = list.findIndex((section) => section.id === id);
      setSelectedId((list[index + 1] ?? list[index - 1])?.id);
      changeSections(() => list.toSpliced(index, 1));
      toast(`“${nameOf(list[index])}” was deleted`, {
        duration: 10_000,
        action: { label: 'Undo', onClick: () => restoreSection(index, list[index]) },
      });
    },
  };
  /** A new section goes below the selected one. */
  const addSection = (type) => {
    const section = newSection(type);
    const index = latest.current.sections.findIndex(({ id }) => id === selectedId);
    changeSections((list) => insertAt(list, index < 0 ? list.length : index + 1, section));
    close();
    actions.select(section.id);
  };

  const refreshWebsite = () => queryClient.invalidateQueries({ queryKey: LEGALIZATION_KEY });

  const saveNow = () => run(() => saver.save({ event: 'SAVED' }), 'Draft saved');
  const publish = () =>
    run(async () => {
      await saver.save({ event: 'PUBLISHED' });
      await refreshWebsite();
    }, 'Published');
  const unpublish = () =>
    run(async () => {
      const result = await unpublishPage(target);
      setState((current) => ({ ...current, page: { ...current.page, ...result } }));
      close();
      await refreshWebsite();
    }, 'Unpublished');
  const preview = () =>
    run(async () => {
      // The preview comes from the server, so a new page is saved first.
      await saver.save(page ? {} : { event: 'SAVED' });
      setDialog('preview');
    });

  /** Replaces a text or the whole page. The server adds the old one to the history first. */
  const replace = (apply, event, message) =>
    run(async () => {
      close();
      await saver.save();
      apply();
      await saver.save({ event, isDraftKept: true });
    }, message);
  const replacePage = (next, event, message) =>
    replace(
      () => {
        show(next);
        setSelectedId(next.sections[0]?.id);
        setEdition((current) => current + 1);
      },
      event,
      message,
    );
  const importText = (apply) => replace(apply, 'IMPORTED', 'Imported as a draft');
  const copyInherited = () =>
    run(async () => {
      const copy = await getPageDocument(inherited.id);
      await replacePage(copy.document, 'COPIED', 'Copied. Changes here do not affect the other page.');
    });
  const keepMine = () =>
    run(async () => {
      const latest = await getPage(target);
      await saver.overwrite(latest.page?.version ?? 0);
    }, 'Your version was saved. The other one is in the history.');

  const isConflict = status === 'conflict';
  const isLocked = isBusy || isConflict;
  const notice = visibility({ page, isReachable, path, target });
  const selected = sections.find(({ id }) => id === selectedId);

  return (
    <div
      onKeyDown={(event) => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
          event.preventDefault();
          if (!isLocked) saveNow();
        }
      }}
    >
      <div className="mt-1 mb-4 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-extrabold tracking-tight text-primary">{title}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            <Badge tone={page?.isPublished ? 'good' : 'waiting'}>
              {page?.isPublished ? 'Published' : 'Draft'}
            </Badge>
            {page?.hasUnpublishedChanges && <Badge tone="waiting">Unpublished changes</Badge>}
            <span role="status" className="text-muted">
              {isSaved ? page && `Saved ${formatDateTime(page.updatedAt)}` : SAVE_TEXT[status]}
              {status === 'failed' && `: ${error.message}. Keep this window open.`}
            </span>
            {page?.isPublished && isReachable && (
              <a
                href={path}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold hover:underline"
              >
                View on the website
                <ExternalLink aria-hidden="true" className="size-4" />
              </a>
            )}
          </p>
          {notice && <p className="mt-2 text-muted">{notice}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {page?.isPublished && (
            <Button variant="outline" disabled={isLocked} onClick={() => setDialog('unpublish')}>
              <GlobeLock aria-hidden="true" className="size-5" />
              Unpublish
            </Button>
          )}
          <Button variant="outline" disabled={isLocked} onClick={saveNow}>
            <Save aria-hidden="true" className="size-5" />
            Save draft
          </Button>
          <Button disabled={isLocked} onClick={publish}>
            <Globe aria-hidden="true" className="size-5" />
            Publish
          </Button>
        </div>
      </div>

      {isConflict && (
        <div
          ref={bringIntoView}
          role="alert"
          className="mb-4 rounded-xl border border-red-700 bg-red-50 p-4 sm:p-5"
        >
          <p className="font-bold">This page was changed in another window or by someone else.</p>
          <p className="mt-1">Your last changes are only in this window. Which version do you want?</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button disabled={isBusy} onClick={keepMine}>
              Keep mine
            </Button>
            <Button variant="outline" disabled={isBusy} onClick={onReload}>
              Open the other one, and lose mine
            </Button>
          </div>
        </div>
      )}

      {!page && inherited && (
        <div className="mb-4 rounded-xl border border-line bg-white p-4 sm:p-5">
          <p>
            There is no page here yet, so customers see the page of{' '}
            <Link to={pageEditorPath(inherited.target)} className="font-semibold underline">
              {inherited.title}
            </Link>
            . What you publish here replaces it on this page only.
          </p>
          <Button variant="outline" className="mt-3" disabled={isLocked} onClick={copyInherited}>
            <CopyPlus aria-hidden="true" className="size-5" />
            Start from a copy of it
          </Button>
        </div>
      )}

      <div className="mb-3 flex flex-wrap gap-2">
        <Button variant="outline" className="bg-white" disabled={isLocked} onClick={() => setDialog('copy')}>
          <CopyPlus aria-hidden="true" className="size-5" />
          Copy from a page
        </Button>
        <Button
          variant="outline"
          className="bg-white"
          disabled={isLocked || !page}
          onClick={() => setDialog('history')}
        >
          <History aria-hidden="true" className="size-5" />
          History
        </Button>
        <Button variant="outline" className="bg-white" disabled={isLocked} onClick={preview}>
          <Eye aria-hidden="true" className="size-5" />
          Preview
        </Button>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[21rem_minmax(0,1fr)]">
        <div className="lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto lg:p-0.5">
          <SectionList sections={sections} selectedId={selectedId} actions={actions} />
        </div>
        <div ref={form} className="min-w-0 scroll-mt-20">
          {selected ? (
            <SectionForm
              key={`${selected.id} ${edition}`}
              section={selected}
              suggestions={linkSuggestions(sections)}
              onChange={(values) =>
                changeSections((list) => change(list, selected.id, values))
              }
              onImport={importText}
            />
          ) : (
            <p className="rounded-xl border border-dashed border-primary/40 p-8 text-center text-muted">
              {sections.length > 0
                ? 'Choose a section to change it.'
                : 'This page is empty. Add the first section.'}
            </p>
          )}
        </div>
      </div>

      {dialog === 'add' && <AddSectionDialog onAdd={addSection} onClose={close} />}
      {dialog === 'copy' && (
        <CopyDialog
          onCopy={(copy) =>
            replacePage(copy, 'COPIED', 'Copied. Changes here do not affect the other page.')
          }
          onClose={close}
        />
      )}
      {dialog === 'history' && (
        <HistoryDialog
          pageId={page.id}
          target={target}
          onRestore={(version) => replacePage(version, 'RESTORED', 'Restored as a draft')}
          onClose={close}
        />
      )}
      {dialog === 'preview' && (
        <PreviewDialog title={title} src={pagePreviewPath(target)} onClose={close} />
      )}
      {dialog === 'unpublish' && (
        <ConfirmModal
          title={`Unpublish ${title}?`}
          confirmLabel="Unpublish"
          isBusy={isBusy}
          onConfirm={unpublish}
          onClose={close}
        >
          {isTemplate(target) && 'Its texts disappear from every page that uses them. '}
          {!isTemplate(target) && (inherited
            ? `Customers will see the page of ${inherited.title} instead. `
            : 'Customers will see the standard page instead. ')}
          Your draft and its history stay here.
        </ConfirmModal>
      )}
    </div>
  );
}

/** Builds the page of a service, country, state, city or combination from sections. */
export default function PageEditor() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const target = targetIn(searchParams);
  const { data, error, dataUpdatedAt, isFetching, refetch } = useQuery({
    queryKey: ['cms', 'page', target],
    queryFn: ({ signal }) => getPage(target, { signal }),
    // The builder holds the newest version, so it is loaded only when the page opens.
    staleTime: Infinity,
    gcTime: 0,
  });

  return (
    <>
      <button
        type="button"
        onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate(LIST_PATH))}
        className="inline-flex min-h-11 items-center gap-2 font-medium hover:underline"
      >
        <ArrowLeft aria-hidden="true" className="size-5" />
        Back
      </button>
      {error && <LoadError title="The page could not be loaded" error={error} onRetry={refetch} />}
      {!error && !data && <p role="status">Loading…</p>}
      {!error && data && (
        <Workspace
          key={`${JSON.stringify(target)} ${dataUpdatedAt}`}
          target={target}
          initial={data}
          onReload={isFetching ? undefined : () => refetch()}
        />
      )}
    </>
  );
}
