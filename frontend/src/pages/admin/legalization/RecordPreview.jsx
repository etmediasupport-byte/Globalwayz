import { Checklist, FaqList, PointList, ReviewList } from '../../../components/sections/lists.jsx';
import {
  fromDocument,
  fromFaq,
  fromReview,
  fromStep,
} from '../../../components/sections/records.js';

const VIEWS = {
  faqs: (rows) => <FaqList items={rows.map(fromFaq)} isOpen />,
  steps: (rows) => <PointList items={rows.map(fromStep)} isNumbered />,
  documents: (rows) => <Checklist items={rows.map(fromDocument)} />,
  reviews: (rows) => (
    <ReviewList
      items={rows.map(({ applicationId, isVerified = Boolean(applicationId), about, ...row }) =>
        fromReview({
          ...row,
          isVerified,
          about: about ?? [row.service?.name, row.country?.name].filter(Boolean).join(', '),
        }),
      )}
    />
  ),
};

/** Records as they look on the website. name: a resource with hasPreview. */
export const RecordPreview = ({ name, rows }) => (
  <div className="rounded-xl border border-line bg-background p-4 sm:p-6">{VIEWS[name](rows)}</div>
);
