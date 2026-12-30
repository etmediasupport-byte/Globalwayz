import { useParams } from 'react-router-dom';
import { CasePage } from '../admin/legalization/cases/CasePage.jsx';

/** list: applications or enquiries */
export function StaffCasePage({ list }) {
  const { id } = useParams();
  return <CasePage key={id} kind={list === 'enquiries' ? 'enquiry' : 'application'} id={id} />;
}
