import { PriceBreakdown } from '../../../components/legalization/PriceCalculator.jsx';
import { DetailList } from '../../../components/ui/DetailList.jsx';
import { formatDateTime } from '../../../utils/dates.js';
import { issuedIn } from '../../../utils/places.js';

const answerText = ({ type, value, text }) => (type === 'CHECKBOX' ? 'Yes' : (text ?? value));

export function ApplicationDetails({ application }) {
  const { translationOption: translation, translationPages: pages, quote } = application;
  return (
    <>
      <DetailList
        rows={[
          ['Reference', application.reference],
          ['Customer', application.customerName],
          ['Email', application.email],
          ['Phone', application.phone],
          ['Service', application.service.name],
          ['Used in', application.country?.name],
          ['Visa category', application.visaCategory?.name],
          ['Issued in', issuedIn(application)],
          [
            'Deliver to',
            [
              application.deliveryAddress,
              application.deliveryState?.name,
              application.deliveryCountry?.name,
            ]
              .filter(Boolean)
              .join('\n'),
          ],
          ['Speed', application.processingTime?.name],
          [
            'Translation',
            translation &&
              `${translation.sourceLanguage} to ${translation.targetLanguage}, ${pages} ${pages === 1 ? 'page' : 'pages'}`,
          ],
          ...application.answers.map((answer) => [answer.label, answerText(answer)]),
          ['Received', formatDateTime(application.createdAt)],
        ]}
      />
      <div className="mt-5 rounded-lg bg-mist p-5">
        {application.total === null ? (
          <p className="font-semibold">No price was set for these choices.</p>
        ) : (
          <PriceBreakdown quote={quote} />
        )}
      </div>
    </>
  );
}
