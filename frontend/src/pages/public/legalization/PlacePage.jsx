import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { placePageData } from '../../../components/sections/pageData.jsx';
import { SectionPage } from '../../../components/sections/SectionPage.jsx';
import { usePageMeta } from '../../../hooks/usePageMeta.js';
import { getLegalizationPlace } from '../../../services/legalizationService.js';

function placeIn({ country, state, city }) {
  if (country) return ['countries', country];
  return city ? ['cities', city] : ['states', state];
}

/** A destination country, or a state or city that issues documents. */
export default function PlacePage() {
  const [kind, slug] = placeIn(useParams());
  const query = useQuery({
    queryKey: ['legalization', 'place', kind, slug],
    queryFn: ({ signal }) => getLegalizationPlace(kind, slug, { signal }),
  });
  usePageMeta(query.data?.meta);
  return <SectionPage query={query} toData={placePageData} />;
}
