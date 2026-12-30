import { useState } from 'react';
import { CopyButton } from '../../../components/ui/CopyButton.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { Panel } from '../../../components/ui/Panel.jsx';
import { CONTROL } from '../../../components/forms/controlStyles.js';
import { PATHS } from '../../../constants/paths.js';
import { createReviewLink } from '../../../services/legalizationService.js';
import { StatusBadge } from './StatusBadge.jsx';
import { REVIEW_STATUSES } from './statuses.js';
import { useChange } from './useLegalization.js';

/** Asks the customer of a completed application for a review. */
export function ReviewLink({ application: { id, status, archivedAt, review } }) {
  const [link, setLink] = useState('');
  const create = useChange(async () => {
    const token = await createReviewLink(id);
    setLink(`${window.location.origin}${PATHS.REVIEW}#${token}`);
  });

  if (!review && (status.stage !== 'COMPLETED' || archivedAt)) return null;
  return (
    <Panel title="Review">
      {review && (
        <p className="flex flex-wrap items-center gap-2">
          The customer sent a review.
          <StatusBadge statuses={REVIEW_STATUSES} status={review.status} />
        </p>
      )}
      {!review && !link && (
        <>
          <p className="mb-3 text-muted">
            Send the customer a link to write one review of this application. It works for 90 days. A
            new link replaces the earlier one, also one that was emailed.
          </p>
          <Button variant="outline" disabled={create.isPending} onClick={() => create.mutate({})}>
            Create review link
          </Button>
        </>
      )}
      {!review && link && (
        <>
          <p className="mb-2 text-muted">
            Copy it now, because it is shown only once. Send it only to this customer.
          </p>
          <input
            readOnly
            aria-label="Review link"
            value={link}
            onFocus={(event) => event.target.select()}
            className={`${CONTROL} mb-3`}
          />
          <CopyButton text={link}>Copy link</CopyButton>
        </>
      )}
    </Panel>
  );
}
