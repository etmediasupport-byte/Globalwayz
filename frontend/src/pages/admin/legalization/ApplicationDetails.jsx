import { DetailList } from '../../../components/ui/DetailList.jsx';
import { formatDateTime } from '../../../utils/dates.js';
import { translationText } from '../../../utils/pricing.js';
import { issuedIn } from '../../../utils/places.js';
import { SavedQuote } from './SavedQuote.jsx';

const answerText = ({ type, value, text }) => (type === 'CHECKBOX' ? 'Yes' : (text ?? value));

export function ApplicationDetails({ application }) {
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
          ['Documents', application.documentCount],
          ['Speed', application.processingOption?.name],
          ['Translation', translationText(application)],
          ...application.answers.map((answer) => [answer.label, answerText(answer)]),
          ['Received', formatDateTime(application.createdAt)],
        ]}
      />
      <SavedQuote quote={application.quote} snapshot={application.pricingSnapshot} />
    </>
  );
}
