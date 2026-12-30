import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { placePageData, servicePageData } from '../../../../components/sections/pageData.jsx';
import { SectionPage } from '../../../../components/sections/SectionPage.jsx';
import { previewPage } from '../../../../services/cmsService.js';
import { targetIn } from '../../../../utils/pageTarget.js';

const AS_PREVIEW = { isPreview: true };

/** The draft of a page, drawn by the same components as the website. */
export default function PagePreview() {
  const [searchParams] = useSearchParams();
  const target = targetIn(searchParams);
  const revisionId = searchParams.get('revisionId') ?? undefined;
  const query = useQuery({
    queryKey: ['cms', 'preview', target, revisionId],
    queryFn: ({ signal }) => previewPage(target, revisionId, { signal }),
    staleTime: 0,
  });
  const { service, place } = query.data ?? {};
  return (
    <SectionPage
      query={{ ...query, data: service ?? place }}
      toData={(page) =>
        service ? servicePageData(page, AS_PREVIEW) : placePageData(page, AS_PREVIEW)
      }
    />
  );
}
