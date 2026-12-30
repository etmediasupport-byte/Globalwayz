/** The service and choices of an opened quote, as [label, text] pairs. */
export const orderRows = ({ service, choices }) => {
  const { translationPages: pages } = choices;
  return [
    ['Service', service.name],
    ['Used in', choices.destination],
    ['Issued in', choices.issuedIn],
    ['Reason', choices.visaCategory],
    ['Documents', choices.documentCount],
    [
      'Translation',
      choices.translation && `${choices.translation}, ${pages} ${pages === 1 ? 'page' : 'pages'}`,
    ],
    ...(choices.others ?? []).map(({ label, text }) => [label, text]),
  ].filter(([, value]) => value);
};
