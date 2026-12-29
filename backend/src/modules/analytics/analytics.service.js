import { ROLES } from '../../constants/roles.js';
import * as analyticsRepository from './analytics.repository.js';

export async function getAdminOverview() {
  const [counts, legalization] = await Promise.all([
    analyticsRepository.countActiveUsersByRole(),
    analyticsRepository.countWaitingLegalization(),
  ]);
  const accounts = Object.fromEntries(
    Object.values(ROLES).map((role) => [role, counts[role] ?? 0]),
  );

  // Visa applications, documents, payments and refunds have no tables yet, so they are truly empty.
  // Replace each part with a query when its module is built.
  return {
    accounts,
    attention: {
      apostilleEnquiries: legalization.enquiries,
      apostilleApplications: legalization.applications,
      partnerApprovals: 0,
      documentsToCheck: 0,
      unassignedApplications: 0,
      refundRequests: 0,
    },
    pipeline: { started: 0, collecting: 0, checking: 0, submitted: 0, decided: 0 },
    thisMonth: { received: 0, approved: 0, collected: 0 },
    dailyApplications: [], // { date: 'YYYY-MM-DD', count }
    recentApplications: [], // { id, reference, customer, destination, status, receivedAt }
  };
}
