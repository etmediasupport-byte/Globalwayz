import { getPrisma } from '../../config/database.js';
import { ROLES } from '../../constants/roles.js';
import { AppError } from '../../utils/AppError.js';

const MODELS = { enquiry: 'legalizationEnquiry', application: 'legalizationApplication' };
const OWNERS = { enquiry: 'enquiryId', application: 'applicationId' };

/** The columns of an event as staff see it. */
export const EVENT_SELECT = {
  id: true,
  type: true,
  actor: true,
  statusName: true,
  note: true,
  details: true,
  isShared: true,
  createdAt: true,
  createdBy: { select: { email: true } },
};

/** Events of one moment keep their order. owner: { enquiryId } or { applicationId } */
export async function saveEvents(tx, owner, events) {
  if (events.length === 0) return;
  const now = Date.now();
  await tx.legalizationEvent.createMany({
    data: events.map((event, index) => ({
      ...event,
      ...owner,
      createdAt: new Date(now + index),
    })),
  });
}

/** Changes a case and adds to its history, together. more(tx) can change something else with it. */
export async function updateCase(kind, id, { data = {}, events = [] }, more) {
  const prisma = await getPrisma();
  return prisma.$transaction(async (tx) => {
    await tx[MODELS[kind]].update({ where: { id }, data, select: { id: true } });
    const result = await more?.(tx);
    await saveEvents(tx, { [OWNERS[kind]]: id }, events);
    return result;
  });
}

/** Adds to the history without changing the case. owner: empty for an event of no single case */
export async function addEvent(event, owner = {}) {
  const prisma = await getPrisma();
  await saveEvents(prisma, owner, [event]);
}

export async function isAssignedTo(kind, id, userId) {
  const prisma = await getPrisma();
  return (await prisma[MODELS[kind]].count({ where: { id, assignedToId: userId } })) > 0;
}

export async function findStatus(id) {
  const prisma = await getPrisma();
  return prisma.legalizationStatus.findUnique({ where: { id } });
}

/** A status that the website gives by itself. It can be renamed but not removed. */
export async function findStatusByKey(key) {
  const prisma = await getPrisma();
  return prisma.legalizationStatus.findUniqueOrThrow({ where: { key } });
}

/** Someone who can work on cases, or null. */
export async function findAssignee(id) {
  const prisma = await getPrisma();
  return prisma.user.findFirst({
    where: { id, isActive: true, role: { in: [ROLES.SUPER_ADMIN, ROLES.STAFF] } },
    select: { id: true, email: true },
  });
}

/** The audit trail. */
export async function listEvents({ where, skip, take }) {
  const prisma = await getPrisma();
  const [items, total] = await Promise.all([
    prisma.legalizationEvent.findMany({
      where,
      select: {
        ...EVENT_SELECT,
        enquiry: { select: { id: true, reference: true, name: true } },
        application: { select: { id: true, number: true, customerName: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip,
      take,
    }),
    prisma.legalizationEvent.count({ where }),
  ]);
  return { items, total };
}

// --- Documents that staff ask for ---

export const createRequests = (applicationId, items, change) =>
  updateCase('application', applicationId, change, (tx) => {
    const now = Date.now();
    return tx.legalizationDocumentRequest.createMany({
      // Different times keep the order in which they were entered.
      data: items.map((item, index) => ({
        ...item,
        applicationId,
        createdAt: new Date(now + index),
      })),
    });
  });

/** Changes a request, but only while it has one of the statuses in from. */
export const updateRequest = (applicationId, id, from, data, change) =>
  updateCase('application', applicationId, change, async (tx) => {
    const { count } = await tx.legalizationDocumentRequest.updateMany({
      where: { id, applicationId, status: { in: from } },
      data,
    });
    if (count === 0) {
      throw new AppError(409, 'REQUEST_CHANGED', 'This request was changed in the meantime');
    }
  });

