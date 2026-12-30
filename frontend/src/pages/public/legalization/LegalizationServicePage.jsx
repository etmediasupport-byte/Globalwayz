import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { servicePageData } from '../../../components/sections/pageData.jsx';
import { SectionPage } from '../../../components/sections/SectionPage.jsx';
import { usePageMeta } from '../../../hooks/usePageMeta.js';
import { PATHS } from '../../../constants/paths.js';
import { getLegalizationService } from '../../../services/legalizationService.js';

/** A service, or one of its combinations with a destination and an issuing place. */
export default function LegalizationServicePage() {
  const { slug, ...address } = useParams();
  const query = useQuery({
    queryKey: ['legalization', 'service', slug, address],
    queryFn: ({ signal }) => getLegalizationService(slug, address, { signal }),
  });
  usePageMeta(query.data?.meta);
  const wider = address.destination && {
    to: `${PATHS.LEGALIZATION}/${slug}`,
    label: 'See this service for other places',
  };
  return <SectionPage query={query} toData={servicePageData} wider={wider} />;
}
