import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Modal } from '../../../../components/modals/Modal.jsx';
import { Button } from '../../../../components/ui/Button.jsx';
import { LoadError } from '../../../../components/ui/LoadError.jsx';
import { getRevision, getRevisions } from '../../../../services/cmsService.js';
import { formatDateTime } from '../../../../utils/dates.js';
import { pagePreviewPath } from '../../../../utils/pageTarget.js';
import { PreviewFrame } from './PreviewFrame.jsx';

const EVENTS = {
  AUTOSAVED: 'Saved automatically',
  SAVED: 'Saved',
  IMPORTED: 'Imported from Word',
  COPIED: 'Copied from another page',
  RESTORED: 'Earlier version restored',
  PUBLISHED: 'Published',
};

/** onRestore(document) puts a version back into the builder. */
export function HistoryDialog({ pageId, target, onRestore, onClose }) {
  const [chosen, setChosen] = useState(null);
  const list = useQuery({
    queryKey: ['cms', 'revisions', pageId],
    queryFn: ({ signal }) => getRevisions(pageId, { signal }),
    staleTime: 0,
  });
  const id = chosen ?? list.data?.[0]?.id;
  const revision = useQuery({
    queryKey: ['cms', 'revision', pageId, id],
    queryFn: ({ signal }) => getRevision(pageId, id, { signal }),
    enabled: Boolean(id),
    staleTime: Infinity,
  });
  const failed = [list, revision].find(({ error }) => error);

  return (
    <Modal title="Revision history" isWide onClose={onClose}>
      {failed && (
        <LoadError title="The history could not be loaded" error={failed.error} onRetry={failed.refetch} />
      )}
      {list.isPending && <p role="status">Loading…</p>}
      {list.data?.length === 0 && (
        <p className="text-muted">
          There are no earlier versions yet. One is added when you save, publish, import or copy, and
          every 10 minutes while you write.
        </p>
      )}
      {!failed && list.data?.length > 0 && (
        <div className="grid gap-5 md:grid-cols-[17rem_1fr]">
          <ol className="max-h-48 space-y-1 overflow-y-auto md:max-h-[60vh]">
            {list.data.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  aria-pressed={item.id === id}
                  onClick={() => setChosen(item.id)}
                  className="w-full rounded-lg px-3 py-2 text-left hover:bg-mist aria-pressed:bg-primary aria-pressed:text-white"
                >
                  <span className="block font-semibold">{formatDateTime(item.createdAt)}</span>
                  <span className="block text-sm">{EVENTS[item.event]}</span>
                  {item.author && <span className="block text-sm break-all">{item.author}</span>}
                </button>
              </li>
            ))}
          </ol>
          <div className="min-w-0">
            <PreviewFrame
              key={id}
              src={pagePreviewPath(target, id)}
              title="The page in this version"
              width={1280}
            />
            <Button
              className="mt-4"
              disabled={!revision.data}
              onClick={() => onRestore(revision.data.document)}
            >
              Restore this version
            </Button>
            <p className="mt-2 text-sm text-muted">
              It becomes your draft. The website changes only when you publish.
            </p>
          </div>
        </div>
      )}
    </Modal>
  );
}
