import { Prisma } from '@prisma/client';
import { getPrisma } from '../../config/database.js';
import { toTranslation } from './legalization.repository.js';

const nameOf = { select: { name: true } };
const NEWEST_FIRST = [{ createdAt: 'desc' }, { id: 'asc' }];
const labelOnly = { select: { label: true } };
const translationNames = { select: { sourceLanguage: labelOnly, targetLanguage: labelOnly } };
const ENQUIRY_INCLUDE = {
  service: { select: { name: true, slug: true } },
  country: nameOf,
  originCountry: nameOf,
  state: nameOf,
  city: nameOf,
  visaCategory: nameOf,
  processingOption: nameOf,
  translationOption: translationNames,
  application: { select: { id: true, number: true } },
};
// The hash is only needed to find a quote.
const ENQUIRY_SHAPE = { include: ENQUIRY_INCLUDE, omit: { tokenHash: true, draft: true } };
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
  formVersion: { select: { number: true, template: nameOf } },
};

const CHOSEN = ['visaCategory', 'processingOption', 'translationOption'];

/** Shows options by the names they had when they were chosen, even if they were renamed since. */
function toRecord(row) {
  if (!row) return row;
  const { labels, ...record } = row;
  record.translationOption &&= toTranslation(record.translationOption);
  for (const key of CHOSEN) {
    if (record[key] && labels?.[key]) record[key] = { ...record[key], name: labels[key] };
  }
  return { ...record, labels };
}

/** The current names of the chosen options, as they are saved in labels. */
export async function findLabels({ visaCategoryId, processingOptionId, translationOptionId }) {
  const prisma = await getPrisma();
  const find = (model, id, query) =>
    id ? prisma[model].findUnique({ where: { id }, ...query }) : null;
  const [visaCategory, processingOption, translationOption] = await Promise.all([
    find('legalizationVisaCategory', visaCategoryId, nameOf),
    find('legalizationProcessingOption', processingOptionId, nameOf),
    find('legalizationTranslationOption', translationOptionId, translationNames),
  ]);
  return {
    visaCategory: visaCategory?.name ?? null,
    processingOption: processingOption?.name ?? null,
    translationOption: translationOption && toTranslation(translationOption).name,
  };
}

async function list(model, shape, { where, skip, take }) {
  const prisma = await getPrisma();
  const [items, total] = await Promise.all([
    prisma[model].findMany({ where, ...shape, orderBy: NEWEST_FIRST, skip, take }),
    prisma[model].count({ where }),
  ]);
  return { items: items.map(toRecord), total };
}

export const listEnquiries = (query) => list('legalizationEnquiry', ENQUIRY_SHAPE, query);
export const listApplications = (query) =>
  list('legalizationApplication', { include: APPLICATION_INCLUDE }, query);

export async function createEnquiry(data) {
  const prisma = await getPrisma();
  return toRecord(await prisma.legalizationEnquiry.create({ data, ...ENQUIRY_SHAPE }));
}

export async function findEnquiry(id) {
  const prisma = await getPrisma();
  return toRecord(
    await prisma.legalizationEnquiry.findUnique({
      where: { id },
      ...ENQUIRY_SHAPE,
    }),
  );
}

/** tokenHash: see quotes.service.js. */
export async function findQuote(tokenHash) {
  const prisma = await getPrisma();
  return toRecord(
    await prisma.legalizationEnquiry.findFirst({
      where: { tokenHash, tokenExpiresAt: { gt: new Date() }, archivedAt: null },
      include: ENQUIRY_INCLUDE,
      omit: { tokenHash: true },
    }),
  );
}

/** Changes a quote only while nobody works with it. Resolves to null otherwise. */
export async function updateNewQuote(id, data) {
  const prisma = await getPrisma();
  const { count } = await prisma.legalizationEnquiry.updateMany({
    where: { id, status: 'NEW', archivedAt: null, application: { is: null } },
    data,
  });
  return count === 0 ? null : findEnquiry(id);
}

/** Changes the choices of a quote until the application is sent. Resolves to whether it was not. */
export async function updateOpenQuote(id, data) {
  const prisma = await getPrisma();
  const { count } = await prisma.legalizationEnquiry.updateMany({
    where: { id, archivedAt: null, application: { is: null } },
    data,
  });
  return count > 0;
}

export async function updateEnquiry(id, data) {
  const prisma = await getPrisma();
  return toRecord(
    await prisma.legalizationEnquiry.update({ where: { id }, data, ...ENQUIRY_SHAPE }),
  );
}

export async function findApplication(id) {
  const prisma = await getPrisma();
  const application = await prisma.legalizationApplication.findUnique({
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
  return toRecord(application);
}

/**
 * Saves the application, its first history entry, its files and the enquiry it came from together.
 */
export async function createApplication(data, createdById, fileIds = []) {
  const prisma = await getPrisma();
  return prisma.$transaction(async (tx) => {
    if (data.enquiryId) {
      await tx.legalizationEnquiry.update({
        where: { id: data.enquiryId },
        data: { status: 'CONVERTED', draft: Prisma.DbNull, draftSavedAt: null },
      });
    }
    const application = await tx.legalizationApplication.create({
      data,
      include: APPLICATION_INCLUDE,
    });
    if (fileIds.length > 0) {
      await tx.legalizationFile.updateMany({
        where: { id: { in: fileIds } },
        data: { applicationId: application.id, isAttached: true },
      });
    }
    await tx.legalizationApplicationEvent.create({
      data: {
        applicationId: application.id,
        status: application.status,
        note: createdById ? 'Application created' : 'Sent by the customer from the website',
        createdById,
      },
    });
    return toRecord(application);
  });
}

export async function updateApplication(id, data) {
  const prisma = await getPrisma();
  return toRecord(
    await prisma.legalizationApplication.update({
      where: { id },
      data,
      include: APPLICATION_INCLUDE,
    }),
  );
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
