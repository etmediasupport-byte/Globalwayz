import { CaseList } from '../admin/legalization/cases/CaseList.jsx';

/** The work of one person. Super admins decide who gets what. */
export default function StaffDashboardPage() {
  return (
    <>
      <h1 className="mb-6 text-3xl font-extrabold tracking-tight text-primary">Your work</h1>
      <div className="space-y-6">
        <CaseList kind="application" title="Applications" />
        <CaseList kind="enquiry" title="Enquiries" />
      </div>
    </>
  );
}
