import { getPrisma } from '../../config/database.js';

const nameOf = { select: { name: true } };
const NEWEST_FIRST = [{ createdAt: 'desc' }, { id: 'asc' }];
const translationNames = { select: { sourceLanguage: true, targetLanguage: true } };
const ENQUIRY_INCLUDE = {
  service: nameOf,
  country: nameOf,
  originCountry: nameOf,
  state: nameOf,
  city: nameOf,
  visaCategory: nameOf,
  processingOption: nameOf,
  translationOption: translationNames,
  application: { select: { id: true, number: true } },
};
const APPLICATION_INCLUDE = {
  service: nameOf,
  country: nameOf,
  originCountry: nameOf,
  state: nameOf,
  city: nameOf,
  deliveryCountry: nameOf,
  deliveryState: nameOf,
  visaCategory: nameOf,
  processingOption: nameOf,
  translationOption: translationNames,
};

async function list(model, include, { where, skip, take }) {
  const prisma = await getPrisma();
  const [items, total] = await Promise.all([
    prisma[model].findMany({ where, include, orderBy: NEWEST_FIRST, skip, take }),
    prisma[model].count({ where }),
  ]);
  return { items, total };
}

export const listEnquiries = (query) => list('legalizationEnquiry', ENQUIRY_INCLUDE, query);
export const listApplications = (query) =>
  list('legalizationApplication', APPLICATION_INCLUDE, query);

export async function createEnquiry(data) {
  const prisma = await getPrisma();
  return prisma.legalizationEnquiry.create({ data, include: ENQUIRY_INCLUDE });
}

export async function findEnquiry(id) {
  const prisma = await getPrisma();
  return prisma.legalizationEnquiry.findUnique({ where: { id }, include: ENQUIRY_INCLUDE });
}

export async function updateEnquiry(id, data) {
  const prisma = await getPrisma();
  return prisma.legalizationEnquiry.update({ where: { id }, data, include: ENQUIRY_INCLUDE });
}

export async function findApplication(id) {
  const prisma = await getPrisma();
  return prisma.legalizationApplication.findUnique({
    where: { id },
    include: {
      ...APPLICATION_INCLUDE,
      events: {
        select: {
          id: true,
          status: true,
          note: true,
          createdAt: true,
          createdBy: { select: { email: true } },
        },
        orderBy: { createdAt: 'desc' },
      },
    },
  });
}

/** Saves the application, its first history entry and the enquiry it came from together. */
export async function createApplication(data, createdById) {
  const prisma = await getPrisma();
  return prisma.$transaction(async (tx) => {
    if (data.enquiryId) {
      await tx.legalizationEnquiry.update({
        where: { id: data.enquiryId },
        data: { status: 'CONVERTED' },
      });
    }
    const application = await tx.legalizationApplication.create({
      data,
      include: APPLICATION_INCLUDE,
    });
    await tx.legalizationApplicationEvent.create({
      data: {
        applicationId: application.id,
        status: application.status,
        note: 'Application created',
        createdById,
      },
    });
    return application;
  });
}

export async function updateApplication(id, data) {
  const prisma = await getPrisma();
  return prisma.legalizationApplication.update({
    where: { id },
    data,
    include: APPLICATION_INCLUDE,
  });
}

export async function addApplicationEvent(applicationId, { status, note, createdById }) {
  const prisma = await getPrisma();
  await prisma.$transaction([
    prisma.legalizationApplicationEvent.create({
      data: { applicationId, status, note, createdById },
    }),
    prisma.legalizationApplication.update({ where: { id: applicationId }, data: { status } }),
  ]);
}
