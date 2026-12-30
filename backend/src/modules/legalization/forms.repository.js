import { Prisma } from '@prisma/client';
import { getPrisma } from '../../config/database.js';
import { updateCase } from './cases.repository.js';

const name = { select: { name: true } };
const ASSIGNMENTS = {
  select: {
    serviceId: true,
    countryId: true,
    originCountryId: true,
    stateId: true,
    service: name,
    country: name,
    originCountry: name,
    state: name,
  },
  orderBy: { targetKey: 'asc' },
};
const SUMMARY = {
  id: true,
  name: true,
  description: true,
  version: true,
  publishedDraft: true,
  publishedVersion: { select: { id: true, number: true, createdAt: true } },
  archivedAt: true,
  updatedAt: true,
  assignments: ASSIGNMENTS,
};

// --- Templates ---

export async function listForms({ where, skip, take }) {
  const prisma = await getPrisma();
  const [items, total] = await Promise.all([
    prisma.legalizationFormTemplate.findMany({
      where,
      select: SUMMARY,
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
      skip,
      take,
    }),
    prisma.legalizationFormTemplate.count({ where }),
  ]);
  return { items, total };
}

export async function findForm(id) {
  const prisma = await getPrisma();
  return prisma.legalizationFormTemplate.findUnique({
    where: { id },
    select: { ...SUMMARY, draftSteps: true },
  });
}

export async function createForm(data) {
  const prisma = await getPrisma();
  return prisma.legalizationFormTemplate.create({ data, select: SUMMARY });
}

/** Resolves to null when another version was saved in the meantime. */
export async function saveDraft(id, version, steps) {
  const prisma = await getPrisma();
  const { count } = await prisma.legalizationFormTemplate.updateMany({
    where: { id, version, archivedAt: null },
    data: { draftSteps: steps, version: version + 1 },
  });
  return count === 0 ? null : findForm(id);
}

/** Saves the draft and adds it as the next published version. Resolves to null like saveDraft. */
export async function publishForm(id, version, steps, publishedById) {
  const prisma = await getPrisma();
  const isSaved = await prisma.$transaction(async (tx) => {
    const { count } = await tx.legalizationFormTemplate.updateMany({
      where: { id, version, archivedAt: null },
      data: { draftSteps: steps, version: version + 1, publishedDraft: version + 1 },
    });
    if (count === 0) return false;
    const latest = await tx.legalizationFormVersion.aggregate({
      where: { templateId: id },
      _max: { number: true },
    });
    const { id: publishedVersionId } = await tx.legalizationFormVersion.create({
      data: { templateId: id, number: (latest._max.number ?? 0) + 1, steps, publishedById },
      select: { id: true },
    });
    await tx.legalizationFormTemplate.update({ where: { id }, data: { publishedVersionId } });
    return true;
  });
  return isSaved ? findForm(id) : null;
}

/** assignments: with their targetKey. Those that are left out are removed. */
export async function saveSettings(id, { assignments, ...data }) {
  const prisma = await getPrisma();
  await prisma.$transaction([
    prisma.legalizationFormAssignment.deleteMany({ where: { templateId: id } }),
    prisma.legalizationFormAssignment.createMany({
      data: assignments.map((assignment) => ({ ...assignment, templateId: id })),
    }),
    prisma.legalizationFormTemplate.update({ where: { id }, data }),
  ]);
  return findForm(id);
}

/** Assignments of other forms to the same places. */
export async function findTakenTargets(id, targetKeys) {
  const prisma = await getPrisma();
  return prisma.legalizationFormAssignment.findMany({
    where: { targetKey: { in: targetKeys }, templateId: { not: id } },
    select: { ...ASSIGNMENTS.select, template: name },
  });
}

export async function updateForm(id, data) {
  const prisma = await getPrisma();
  return prisma.legalizationFormTemplate.update({ where: { id }, data, select: SUMMARY });
}

export async function deleteForm(id) {
  const prisma = await getPrisma();
  await prisma.legalizationFormTemplate.delete({ where: { id }, select: { id: true } });
}

// --- Versions ---

const VERSION = { id: true, templateId: true, number: true, createdAt: true };

export async function findVersions(templateId) {
  const prisma = await getPrisma();
  return prisma.legalizationFormVersion.findMany({
    where: { templateId },
    select: {
      ...VERSION,
      publishedBy: { select: { email: true } },
      _count: { select: { applications: true } },
    },
    orderBy: { number: 'desc' },
  });
}

export async function findVersion(id) {
  const prisma = await getPrisma();
  return prisma.legalizationFormVersion.findUnique({
    where: { id },
    select: { ...VERSION, steps: true, template: name },
  });
}

/** The published forms that are used for a service, a place, or everything. */
export async function findAssignedForms({ serviceId, countryId, originCountryId, stateId }) {
  const prisma = await getPrisma();
  const fits = Object.entries({ serviceId, countryId, originCountryId, stateId }).map(
    ([key, id]) => (id ? { OR: [{ [key]: id }, { [key]: null }] } : { [key]: null }),
  );
  return prisma.legalizationFormAssignment.findMany({
    where: { AND: fits, template: { archivedAt: null, publishedVersionId: { not: null } } },
    select: {
      serviceId: true,
      countryId: true,
      originCountryId: true,
      stateId: true,
      template: { select: { publishedVersionId: true } },
    },
  });
}

// --- What fields offer ---

const ids = { select: { id: true } };

/** Active option lists with their active options, as toFieldOptions needs them. */
export async function findOptionLists(listIds) {
  if (listIds.length === 0) return [];
  const prisma = await getPrisma();
  return prisma.legalizationOptionList.findMany({
    where: { id: { in: listIds }, isActive: true, archivedAt: null },
    select: {
      id: true,
      isActive: true,
      options: {
        where: { isActive: true },
        select: {
          id: true,
          label: true,
          value: true,
          description: true,
          extraFee: true,
          services: ids,
          countries: ids,
          states: ids,
          dependsOn: ids,
        },
        orderBy: [{ sortOrder: 'asc' }, { label: 'asc' }],
      },
    },
  });
}

/** Every country and state, also inactive ones, because a form can offer all of them. */
export async function findAllPlaces() {
  const prisma = await getPrisma();
  const query = { where: { archivedAt: null }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] };
  const select = { id: true, name: true, isActive: true };
  const [countries, states] = await Promise.all([
    prisma.country.findMany({ ...query, select }),
    prisma.state.findMany({ ...query, select: { ...select, countryId: true } }),
  ]);
  return { countries, states };
}

export async function findOptionListId(key) {
  const prisma = await getPrisma();
  const list = await prisma.legalizationOptionList.findUnique({ where: { key }, ...ids });
  return list?.id ?? null;
}

// --- Drafts of customers. They are part of the quote. ---

/** Resolves to the time, or to null when the application was sent in the meantime. */
export async function saveCustomerDraft(enquiryId, draft) {
  const prisma = await getPrisma();
  const draftSavedAt = new Date();
  const { count } = await prisma.legalizationEnquiry.updateMany({
    where: { id: enquiryId, application: { is: null } },
    data: { draft, draftSavedAt },
  });
  return count === 0 ? null : draftSavedAt;
}

/** Nobody can open these any more. */
export async function deleteExpiredDrafts() {
  const prisma = await getPrisma();
  await prisma.legalizationEnquiry.updateMany({
    where: { tokenExpiresAt: { lt: new Date() }, draftSavedAt: { not: null } },
    data: { draft: Prisma.DbNull, draftSavedAt: null },
  });
}

// --- Files ---

export async function createFile(data) {
  const prisma = await getPrisma();
  return prisma.legalizationFile.create({ data, select: { id: true, name: true, size: true } });
}

/** owner: { enquiryId } or { applicationId } */
export async function countFiles(owner) {
  const prisma = await getPrisma();
  return prisma.legalizationFile.count({ where: owner });
}

export async function findFiles(fileIds, owners) {
  const prisma = await getPrisma();
  return prisma.legalizationFile.findMany({
    where: { id: { in: fileIds }, OR: owners },
    select: { id: true, fieldId: true, name: true, size: true },
  });
}

export async function findApplicationFile(applicationId, id) {
  const prisma = await getPrisma();
  return prisma.legalizationFile.findFirst({ where: { id, applicationId } });
}

/** Files of a customer, to show what a draft already has. */
export async function findEnquiryFiles(enquiryId) {
  const prisma = await getPrisma();
  return prisma.legalizationFile.findMany({
    where: { enquiryId, applicationId: null },
    select: { id: true, name: true, size: true },
  });
}

/** Those of a draft are kept as long as the customer can open it. */
export async function findUnusedFiles(before) {
  const prisma = await getPrisma();
  const isOpen = { application: { is: null }, tokenExpiresAt: { gt: new Date() } };
  return prisma.legalizationFile.findMany({
    where: {
      isAttached: false,
      updatedAt: { lt: before },
      OR: [{ enquiryId: null }, { applicationId: { not: null } }, { enquiry: { isNot: isOpen } }],
    },
    select: { id: true, storedName: true },
    take: 100,
  });
}

/** Only while it is still unused, because it could have been sent in the meantime. */
export async function deleteUnusedFile(id) {
  const prisma = await getPrisma();
  const { count } = await prisma.legalizationFile.deleteMany({ where: { id, isAttached: false } });
  return count === 1;
}

/** The form of an application and the files in it are saved together. */
export async function saveApplicationForm(id, data, fileIds, events) {
  await updateCase('application', id, { data, events }, async (tx) => {
    // A file that was replaced is deleted later. Those sent for a request are not part of the form.
    await tx.legalizationFile.updateMany({
      where: { applicationId: id, requestId: null, id: { notIn: fileIds } },
      data: { isAttached: false },
    });
    await tx.legalizationFile.updateMany({
      where: { id: { in: fileIds } },
      data: { applicationId: id, isAttached: true },
    });
  });
}
