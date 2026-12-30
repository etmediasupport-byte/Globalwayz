import { Badge } from '../../../../components/ui/Badge.jsx';
import { listPages } from '../../../../services/cmsService.js';
import { formatDateTime } from '../../../../utils/dates.js';
import { PAGE_KINDS } from '../../../../utils/pageTarget.js';

export const pagesQuery = { queryKey: ['cms', 'pages'], fetchPage: listPages };

export const pageFilters = [
  { name: 'kind', label: 'About', options: PAGE_KINDS },
  {
    name: 'status',
    label: 'Status',
    options: [
      { id: 'published', name: 'Published' },
      { id: 'draft', name: 'Draft' },
    ],
  },
];

export const pageColumns = [
  { label: 'Page', render: ({ title }) => title },
  { label: 'About', render: ({ kind }) => PAGE_KINDS.find(({ id }) => id === kind).name },
  {
    label: 'Status',
    render: ({ isPublished, hasUnpublishedChanges }) => (
      <span className="flex flex-wrap gap-1.5">
        <Badge tone={isPublished ? 'good' : 'waiting'}>{isPublished ? 'Published' : 'Draft'}</Badge>
        {hasUnpublishedChanges && <Badge tone="waiting">Unpublished changes</Badge>}
      </span>
    ),
  },
  { label: 'Last changed', render: ({ updatedAt }) => formatDateTime(updatedAt) },
];
