import { useMutation } from '@tanstack/react-query';
import { CopyPlus } from 'lucide-react';
import { Modal } from '../../../../components/modals/Modal.jsx';
import { ListPanel } from '../../../../components/tables/ListPanel.jsx';
import { Button } from '../../../../components/ui/Button.jsx';
import { getPageDocument } from '../../../../services/cmsService.js';
import { pageColumns, pageFilters, pagesQuery } from './pageLists.jsx';

/** onCopy(document) puts the sections of another page into the builder. */
export function CopyDialog({ onCopy, onClose }) {
  const copy = useMutation({
    mutationFn: getPageDocument,
    onSuccess: ({ document }) => onCopy(document),
  });
  return (
    <Modal title="Copy from another page" isWide onClose={onClose}>
      <p className="mb-5 max-w-3xl text-muted">
        The sections here are replaced by a copy, which you can then change without affecting the
        other page. The sections you have now stay in the history.
      </p>
      {copy.error && (
        <p role="alert" className="mb-4 font-medium text-red-700">
          {copy.error.message}
        </p>
      )}
      <ListPanel
        title="Pages"
        searchHint="Search service or place"
        {...pagesQuery}
        filters={pageFilters}
        columns={pageColumns}
        renderActions={(page) => (
          <Button
            variant="outline"
            disabled={copy.isPending}
            aria-label={`Copy ${page.title}`}
            onClick={() => copy.mutate(page.id)}
          >
            <CopyPlus aria-hidden="true" className="size-5" />
            Copy
          </Button>
        )}
        emptyText="Pages appear here after their first save."
      />
    </Modal>
  );
}
