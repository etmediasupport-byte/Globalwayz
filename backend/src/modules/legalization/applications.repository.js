import { Prisma } from '@prisma/client';
import { getPrisma } from '../../config/database.js';
import { EVENT_SELECT, saveEvents } from './cases.repository.js';
import { toTranslation } from './legalization.repository.js';

const nameOf = { select: { name: true } };
const NEWEST_FIRST = [{ createdAt: 'desc' }, { id: 'asc' }];
const labelOnly = { select: { label: true } };
const translationNames = { select: { sourceLanguage: labelOnly, targetLanguage: labelOnly } };
const assignee = { select: { id: true, email: true } };
const status = {
  select: { id: true, key: true, name: true, description: true, stage: true },
};
const events = {
  select: EVENT_SELECT,
  orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
};
const ENQUIRY_INCLUDE = {
  status,
  assignedTo: assignee,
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
  status,
  assignedTo: assignee,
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

const FILE_SELECT = { id: true, name: true, size: true, createdAt: true };
const CHOSEN = ['visaCategory', 'processingOption', 'translationOption'];

/** Shows options by the names they had when they were chosen, even if they were renamed since. */
function toRecord(row) {
  if (!row) return row;
  const { labels, ...record } = row;
  // Only needed to find the application of a review.
  delete record.reviewTokenHash;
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

const findStatusId = async (tx, key) =>
  (await tx.legalizationStatus.findUniqueOrThrow({ where: { key }, select: { id: true } })).id;

/** statusKey: see legalization_statuses. The first entry of its history is saved with it. */
export async function createEnquiry({ statusKey, ...data }) {
  const prisma = await getPrisma();
  return prisma.$transaction(async (tx) => {
    const statusId = await findStatusId(tx, statusKey);
    const enquiry = await tx.legalizationEnquiry.create({
      data: { ...data, statusId },
      ...ENQUIRY_SHAPE,
    });
    await saveEvents(tx, { enquiryId: enquiry.id }, [
      {
        type: 'CREATED',
        actor: 'CUSTOMER',
        statusId,
        statusName: enquiry.status.name,
        isShared: true,
      },
    ]);
    return toRecord(enquiry);
  });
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

/** With its history, for the page of one enquiry. */
export async function findEnquiryDetails(id) {
  const prisma = await getPrisma();
  return toRecord(
    await prisma.legalizationEnquiry.findUnique({
      where: { id },
      include: { ...ENQUIRY_INCLUDE, events },
      omit: ENQUIRY_SHAPE.omit,
    }),
  );
}

/** tokenHash: see quotes.service.js. */
export async function findQuote(tokenHash) {
  const prisma = await getPrisma();
  return toRecord(
    await prisma.legalizationEnquiry.findFirst({
      where: {
        tokenHash,
        tokenExpiresAt: { gt: new Date() },
        archivedAt: null,
        status: { stage: { not: 'CLOSED' } },
      },
      include: ENQUIRY_INCLUDE,
      omit: { tokenHash: true },
    }),
  );
}

/** Changes a quote only while nobody works with it. Resolves to null otherwise. */
export async function updateNewQuote(id, { statusKey, ...data }) {
  const prisma = await getPrisma();
  const { count } = await prisma.legalizationEnquiry.updateMany({
    where: {
      id,
      status: { stage: 'NEW' },
      assignedToId: null,
      archivedAt: null,
      application: { is: null },
      // Written by staff, such as a new price, or by the customer.
      events: { none: { type: { not: 'CREATED' } } },
    },
    data: { ...data, statusId: await findStatusId(prisma, statusKey) },
  });
  return count === 0 ? null : findEnquiry(id);
}

/** Changes the choices of a quote until the application is sent. Resolves to whether it was not. */
export async function updateOpenQuote(id, data, newEvents = []) {
  const prisma = await getPrisma();
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.legalizationEnquiry.updateMany({
      where: { id, archivedAt: null, application: { is: null } },
      data,
    });
    if (count > 0) await saveEvents(tx, { enquiryId: id }, newEvents);
    return count > 0;
  });
}

export async function findApplication(id) {
  const prisma = await getPrisma();
  const application = await prisma.legalizationApplication.findUnique({
    where: { id },
    include: {
      ...APPLICATION_INCLUDE,
      review: { select: { status: true } },
      events,
      enquiry: { select: { id: true, reference: true, message: true, events } },
      requests: {
        select: {
          id: true,
          name: true,
          note: true,
          status: true,
          problem: true,
          createdAt: true,
          files: { select: FILE_SELECT, orderBy: { createdAt: 'asc' } },
        },
        orderBy: { createdAt: 'asc' },
      },
      files: { where: { isAttached: true }, select: FILE_SELECT, orderBy: { createdAt: 'asc' } },
    },
  });
  if (!application) return application;
  // The history starts with the enquiry.
  const { enquiry, ...record } = toRecord(application);
  if (!enquiry) return record;
  const { events: earlier, ...about } = enquiry;
  return { ...record, enquiry: about, events: [...record.events, ...earlier] };
}

/**
 * Saves the application, its first history entry, its files and the enquiry it came from together.
 */
export async function createApplication(data, createdById, fileIds = []) {
  const prisma = await getPrisma();
  return prisma.$transaction(async (tx) => {
    const statusId = await findStatusId(tx, 'APPLICATION_SUBMITTED');
    // Whoever worked with the enquiry goes on with the application.
    const enquiry =
      data.enquiryId &&
      (await tx.legalizationEnquiry.update({
        where: { id: data.enquiryId },
        data: { statusId, hasCustomerNews: false, draft: Prisma.DbNull, draftSavedAt: null },
        select: { assignedToId: true, hasCustomerNews: true },
      }));
    const application = await tx.legalizationApplication.create({
      data: { ...data, statusId, assignedToId: enquiry?.assignedToId ?? data.assignedToId },
      include: APPLICATION_INCLUDE,
    });
    if (fileIds.length > 0) {
      await tx.legalizationFile.updateMany({
        where: { id: { in: fileIds } },
        data: { applicationId: application.id, isAttached: true },
      });
    }
    await saveEvents(tx, { applicationId: application.id }, [
      {
        type: 'CREATED',
        actor: createdById ? 'STAFF' : 'CUSTOMER',
        createdById,
        statusId,
        statusName: application.status.name,
        isShared: true,
      },
    ]);
    return toRecord(application);
  });
}

/** toEvents(application): what to add to the history for the change. */
export async function updateApplication(id, data, toEvents) {
  const prisma = await getPrisma();
  return prisma.$transaction(async (tx) => {
    const application = toRecord(
      await tx.legalizationApplication.update({
        where: { id },
        data,
        include: APPLICATION_INCLUDE,
      }),
    );
    await saveEvents(tx, { applicationId: id }, toEvents(application));
    return application;
  });
}
