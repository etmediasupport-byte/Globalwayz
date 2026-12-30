import { useLocation } from 'react-router-dom';

/** Tells search engines where a page is on the website, and its questions with their answers. */
export function StructuredData({ trail, faqs }) {
  const { pathname } = useLocation();
  const { origin } = window.location;
  const graph = [
    {
      '@type': 'BreadcrumbList',
      itemListElement: trail.map(({ label, to }, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: label,
        item: origin + (to ?? pathname),
      })),
    },
    ...(faqs.length > 0
      ? [
          {
            '@type': 'FAQPage',
            mainEntity: faqs.map(({ title, text }) => ({
              '@type': 'Question',
              name: title,
              acceptedAnswer: { '@type': 'Answer', text },
            })),
          },
        ]
      : []),
  ];
  // Written by the admin, so it must not be able to end the script element.
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replaceAll(
    '<',
    '\\u003c',
  );
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
