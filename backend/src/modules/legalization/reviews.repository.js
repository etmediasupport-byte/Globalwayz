import { getPrisma } from '../../config/database.js';

export async function saveReviewToken(applicationId, reviewTokenHash, reviewTokenExpiresAt) {
  const prisma = await getPrisma();
  await prisma.legalizationApplication.update({
    where: { id: applicationId },
    data: { reviewTokenHash, reviewTokenExpiresAt },
    select: { id: true },
  });
}

/** The completed application a link was made for, or null when the link is wrong or too old. */
export async function findReviewedApplication(reviewTokenHash) {
  const prisma = await getPrisma();
  const name = { select: { name: true } };
  return prisma.legalizationApplication.findFirst({
    where: {
      reviewTokenHash,
      reviewTokenExpiresAt: { gt: new Date() },
      status: { stage: 'COMPLETED' },
      archivedAt: null,
    },
    select: {
      id: true,
      customerName: true,
      serviceId: true,
      countryId: true,
      originCountryId: true,
      stateId: true,
      service: name,
      country: name,
      review: { select: { id: true } },
    },
  });
}

export async function createReview(data) {
  const prisma = await getPrisma();
  await prisma.legalizationReview.create({ data, select: { id: true } });
}
