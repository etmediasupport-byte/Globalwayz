import { isDeepStrictEqual } from 'node:util';
import { AppError } from '../../utils/AppError.js';
import { hashOf, newToken } from '../../utils/secrets.js';
import * as repository from './applications.repository.js';
import {
  alreadyConverted,
  chosenOptionIds,
  createApplication,
  hasExtras,
  hasSameChoices,
  invalid,
  labelsFor,
  priceFor,
  PRICE_INPUTS,
  priceWithExtras,
} from './applications.service.js';
import { checkAnswers } from './applications.validation.js';
import { updateCase } from './cases.repository.js';
import { emailValues, priceText, toReference } from './cases.texts.js';
import {
  applicationDetails,
  checkForm,
  fileIdsIn,
  prepareForm,
} from './forms.answers.js';
import { saveFile } from './forms.files.js';
import { findPublishedForm, findSubmittedForm, stepsFor } from './forms.published.js';
import * as forms from './forms.repository.js';
import { isFile } from './forms.rules.js';
import { isEmailOn, notify } from './legalization.notifications.js';
import { completeOrigin } from './legalization.places.js';
import { priceService } from './legalization.pricing.js';
import { findActiveChoices } from './legalization.repository.js';
import {
  findPublicService,
  getCalculatorFields,
  getFormFields,
  getOffered,
  notFound,
} from './legalization.service.js';
import { newReference, withNewReference } from './quotes.references.js';

/*
 * A quote is an enquiry with a price. People see its reference. The customer opens it with a secret
 * token instead, which says nothing about them and cannot be guessed.
 */

const VALID_FOR = 30 * 24 * 60 * 60 * 1000;

/**
 * Places that the service lets customers choose must be chosen, since the price depends on them.
 * Other choices must be offered for those places.
 */
async function checkChoices(input) {
  const { countryId, originCountryId, stateId, visaCategoryId, translationOptionId } = input;
  const { countries, originCountries, states, visaCategories, translationOptions } =
    await getOffered(input.serviceId, input);
  const isMissing = (list, id) => id && !list.some((option) => option.id === id);
  const needsOrigin = !originCountryId && originCountries.length > 1;
  const possibleStates = states.filter(
    (state) => !originCountryId || state.countryId === originCountryId,
  );
  const problems = [
    !countryId && countries.length > 0 && ['countryId', 'Choose where you will use the document'],
    needsOrigin && ['originCountryId', 'Choose the country that issued the document'],
    !needsOrigin &&
      !stateId &&
      possibleStates.length > 0 && ['stateId', 'Choose the state that issued the document'],
    isMissing(visaCategories, visaCategoryId) && [
      'visaCategoryId',
      'This is not available for these choices',
    ],
    isMissing(translationOptions, translationOptionId) && [
      'translationOptionId',
      'This is not available for these choices',
    ],
  ].filter(Boolean);
  if (problems.length > 0) {
    throw invalid(problems.map(([field, message]) => ({ field: `body.${field}`, message })));
  }
}

/** When a quote that is given now stops working. */
export const newExpiry = () => new Date(Date.now() + VALID_FOR);

async function saveNewQuote(data) {
  const token = newToken();
  const enquiry = await withNewReference(() =>
    repository.createEnquiry({
      ...data,
      reference: newReference('GWQ'),
      tokenHash: hashOf(token),
      tokenExpiresAt: newExpiry(),
    }),
  );
  return { enquiry, token };
}

/** Whether the customer can go on with an enquiry and make it an application. */
export const canContinue = ({ kind, application, archivedAt, tokenExpiresAt, status }) =>
  kind === 'QUOTE' &&
  !application &&
  !archivedAt &&
  status.stage !== 'CLOSED' &&
  new Date(tokenExpiresAt) > new Date();

/** A new link to a quote, for a customer who is known to own it. An earlier link stops working. */
export async function createQuoteLink(enquiry) {
  if (!canContinue(enquiry)) {
    throw new AppError(409, 'QUOTE_ENDED', 'This quote is no longer valid. Ask us for a new one.');
  }
  const token = newToken();
  await updateCase('enquiry', enquiry.id, { data: { tokenHash: hashOf(token) } });
  return token;
}

/** Checks the choices and works out their price. answers: to the questions of the calculator. */
async function toQuoteData(slug, input, answers) {
  const { id: serviceId } = await findPublicService(slug);
  const choices = { ...(await completeOrigin(input)), serviceId };
  await checkChoices(choices);
  const { saved, problems } = checkAnswers(await getCalculatorFields(serviceId, choices), answers);
  if (problems.length > 0) throw invalid(problems);
  const priced = { ...choices, ...(await priceFor({ ...choices, answers: saved })) };
  return { ...priced, labels: await labelsFor(priced), answers: saved };
}

async function tidyUp() {
  try {
    await forms.deleteExpiredDrafts();
  } catch (error) {
    console.error('Old drafts were not deleted:', error.message);
  }
}

/**
 * Calculates and saves a quote. With the token of an earlier one, that one is replaced as long as
 * nobody works with it, so trying a few choices does not fill the list of enquiries.
 */
export async function createQuote({ website, service: slug, token: oldToken, answers, ...input }) {
  if (website) return {}; // Spam. The sender gets the normal answer and nothing is saved.

  const order = await toQuoteData(slug, input, answers);
  const data = {
    ...order,
    kind: 'QUOTE',
    message: '',
    statusKey: order.total ? 'QUOTATION_GENERATED' : 'ENQUIRY_RECEIVED',
  };
  const old = oldToken ? await repository.findQuote(hashOf(oldToken)) : null;
  const updated = old && (await repository.updateNewQuote(old.id, data));
  const { enquiry, token } = updated
    ? { enquiry: updated, token: oldToken }
    : await saveNewQuote(data);
  tidyUp(); // Not awaited, like the emails below.

  // No second email when nothing in it changed.
  if (!updated || old.email !== data.email || priceText(old) !== priceText(data)) {
    const values = emailValues(enquiry);
    // Not awaited: a slow mail server must not delay the customer.
    notify('ENQUIRY_TEAM', data.email, values);
    notify('ENQUIRY_CUSTOMER', data.email, values);
  }
  return {
    token,
    reference: enquiry.reference,
    expiresAt: enquiry.tokenExpiresAt,
    quote: data.quote,
  };
}

async function findQuote(token) {
  const enquiry = await repository.findQuote(hashOf(token));
  if (!enquiry) {
    throw new AppError(404, 'QUOTE_NOT_FOUND', 'This quote is no longer available');
  }
  return enquiry;
}

const toAnswerValues = (answers) =>
  Object.fromEntries((answers ?? []).map(({ fieldId, value }) => [fieldId, value]));

/** Adds options that were chosen before and are no longer offered, so that the choice can stay. */
function withSavedOption({ options, ...field }, answers) {
  const saved = answers.find(({ fieldId, type }) => fieldId === field.id && type === 'SELECT');
  const isMissing = saved && !options.some(({ id }) => id === saved.value);
  return {
    ...field,
    options: isMissing ? [...options, { id: saved.value, label: saved.text }] : options,
  };
}

/** What a form can be filled in with. */
const formContext = (enquiry) => ({
  choices: enquiry,
  quoted: enquiry.answers ?? [],
  known: { NAME: enquiry.name, EMAIL: enquiry.email, PHONE: enquiry.phone },
});

const fieldsIn = (steps) => steps.flatMap(({ fields }) => fields);

/** The draft for the form in use now. After a change of form, answers stay with the same key. */
async function draftFor({ draft }, version) {
  if (!draft || !version) return null;
  const { formVersionId, stepId, answers, order } = draft;
  if (formVersionId === version.id) return { stepId, answers, order };
  const old = await forms.findVersion(formVersionId);
  const sameKey = (field) => (other) => other.key === field.key && other.type === field.type;
  const moved = fieldsIn(version.steps).flatMap((field) => {
    // A file belongs to the field it was uploaded for.
    const from = !isFile(field) && fieldsIn(old?.steps ?? []).find(sameKey(field));
    return from && from.id in answers ? [[field.id, answers[from.id]]] : [];
  });
  return { stepId, answers: { ...answers, ...Object.fromEntries(moved) }, order };
}

/** The choices of the quote as the website keeps them while they are edited. */
const toOrder = (enquiry) => ({
  service: enquiry.service.slug,
  choices: Object.fromEntries(
    PRICE_INPUTS.filter((key) => key !== 'serviceId').map((key) => [
      key,
      String(enquiry[key] ?? ''),
    ]),
  ),
  answers: toAnswerValues(enquiry.answers),
});

/** What the customer entered, with the questions and lists of the application form. */
export async function openQuote(token) {
  const enquiry = await findQuote(token);
  const { reference, application } = enquiry;
  // Once it was used, the link no longer shows any details.
  if (application) return { reference, applicationReference: toReference(application.number) };

  const version = await findPublishedForm(enquiry);
  const [form, draft, files, fields, { countries, states }] = await Promise.all([
    version && prepareForm(version, formContext(enquiry)),
    draftFor(enquiry, version),
    version ? forms.findEnquiryFiles(enquiry.id) : [],
    // A form template replaces the questions of the service.
    version ? [] : getFormFields(enquiry.serviceId, enquiry),
    findActiveChoices(),
  ]);
  const answers = enquiry.answers ?? [];
  // These decided the price, so they are shown but cannot be changed any more.
  const isFixed = ({ id, isPriced }) =>
    isPriced || answers.some((answer) => answer.fieldId === id && answer.isPriced);
  const asked = fields.filter((field) => !isFixed(field));
  const fixed = answers.filter(({ fieldId }) => !asked.some(({ id }) => id === fieldId));
  return {
    reference,
    expiresAt: enquiry.tokenExpiresAt,
    customer: { name: enquiry.name, email: enquiry.email, phone: enquiry.phone },
    service: enquiry.service,
    choices: {
      destination: enquiry.country?.name ?? null,
      issuedIn: [enquiry.city, enquiry.state, enquiry.originCountry]
        .filter(Boolean)
        .map(({ name }) => name)
        .join(', '),
      visaCategory: enquiry.visaCategory?.name ?? null,
      processingOption: enquiry.processingOption?.name ?? null,
      translation: enquiry.translationOption?.name ?? null,
      translationPages: enquiry.translationPages,
      documentCount: enquiry.documentCount,
      others: fixed.map(({ label, type, text, value }) => ({
        label,
        text: type === 'CHECKBOX' ? 'Yes' : (text ?? value),
      })),
    },
    // Options of other questions can depend on these.
    fixedOptionIds: chosenOptionIds(fixed),
    quote: enquiry.quote,
    form,
    draft,
    files,
    order: toOrder(enquiry),
    answers: toAnswerValues(answers),
    fields: asked
      .map((field) => withSavedOption(field, answers))
      .map(({ id, type, label, helpText, isRequired, options }) => ({
        id,
        type,
        label,
        helpText,
        isRequired,
        options,
      })),
    countries,
    states,
  };
}

/** The choices of a quote. Its price stays as it is, but the service must still be offered. */
async function findQuotedChoices(enquiry) {
  const choices = Object.fromEntries(PRICE_INPUTS.map((key) => [key, enquiry[key]]));
  await findPublicService(enquiry.service.slug);
  const { quote } = await priceService(enquiry.serviceId, choices);
  if (!quote.isOffered) {
    throw new AppError(409, 'UNAVAILABLE', 'This service is no longer available for your choices');
  }
  return choices;
}

async function findOpenQuote(token) {
  const enquiry = await findQuote(token);
  if (enquiry.application) throw alreadyConverted();
  return enquiry;
}

/** Saves a file for a field of the form. It becomes part of the application when that is sent. */
export async function uploadFile({ token, formVersionId, fieldId }, file) {
  const enquiry = await findOpenQuote(token);
  const { steps } = await findSubmittedForm(formVersionId, enquiry);
  const field = fieldsIn(stepsFor(steps, enquiry.serviceId)).find(({ id }) => id === fieldId);
  if (!field || !isFile(field)) throw notFound();
  return saveFile(file, field, { enquiryId: enquiry.id });
}

/**
 * Changes the choices in the application form. The new price is saved with the quote, and the closest
 * form can be another one afterwards, so this resolves to the same as openQuote.
 */
export async function changeChoices({ token, service, answers, ...input }) {
  const enquiry = await findOpenQuote(token);
  const data = await toQuoteData(service, input, answers);
  const isSame =
    hasSameChoices(enquiry, data) && isDeepStrictEqual(enquiry.answers ?? [], data.answers);
  // Without a change, the customer keeps the price of the quote.
  const change = {
    ...(!isSame && data),
    ...(enquiry.draft && { draft: { ...enquiry.draft, order: null } }),
  };
  // Staff set the price before, so they can see that it was replaced.
  const events =
    !isSame && enquiry.quote.isRevised
      ? [
          {
            type: 'QUOTE_REVISED',
            actor: 'CUSTOMER',
            note: 'The price was worked out again, because the choices were changed.',
            details: { before: enquiry.quote, after: data.quote },
            isShared: true,
          },
        ]
      : [];
  if (!(await repository.updateOpenQuote(enquiry.id, change, events))) throw alreadyConverted();
  return openQuote(token);
}

const checkQuotedForm = async (version, enquiry, answers) =>
  checkForm(await prepareForm(version, formContext(enquiry)), answers, {
    owners: [{ enquiryId: enquiry.id, applicationId: null }],
  });

/** The price of the quote, with the extra charges of options chosen in the form. */
async function quoteWith(enquiry, formAnswers) {
  if (!hasExtras(formAnswers, enquiry.answers)) return enquiry.quote;
  const choices = Object.fromEntries(PRICE_INPUTS.map((key) => [key, enquiry[key]]));
  return (await priceWithExtras(enquiry, { ...choices, answers: enquiry.answers, formAnswers })).quote;
}

/**
 * Keeps what the customer entered so far, complete or not. With checkStepId, the answers of that step
 * are checked too. They are saved in any case.
 */
export async function saveDraft({ token, checkStepId, ...draft }) {
  const enquiry = await findOpenQuote(token);
  const savedAt = await forms.saveCustomerDraft(enquiry.id, draft);
  if (!savedAt) throw alreadyConverted();
  const version = await findSubmittedForm(draft.formVersionId, enquiry);
  const { saved, problems } = await checkQuotedForm(version, enquiry, draft.answers);
  if (checkStepId) {
    const step = version.steps.find(({ id }) => id === checkStepId);
    const isInStep = ({ field }) => step?.fields.some(({ id }) => field.split('.')[2] === id);
    const wrong = problems.filter(isInStep);
    if (wrong.length > 0) throw invalid(wrong);
  }
  return { savedAt, quote: await quoteWith(enquiry, saved) };
}

const isConverted = ({ code }) => code === 'CONVERTED';

/**
 * Turns a quote into an application with a filled-in form template. Sending it again gives the same
 * reference, so a lost answer or a second click never makes another application.
 */
export async function submitForm({ token, formVersionId, answers, total }) {
  const enquiry = await findQuote(token);
  const isEmailed = await isEmailOn('APPLICATION_CREATED');
  if (enquiry.application) return { reference: toReference(enquiry.application.number), isEmailed };

  const version = await findSubmittedForm(formVersionId, enquiry);
  const { saved, problems } = await checkQuotedForm(version, enquiry, answers);
  if (problems.length > 0) throw invalid(problems);
  const values = {
    ...(await findQuotedChoices(enquiry)),
    enquiryId: enquiry.id,
    customerName: enquiry.name,
    email: enquiry.email,
    phone: enquiry.phone,
    ...applicationDetails(saved),
  };
  const form = {
    formVersionId,
    formAnswers: saved,
    fileIds: fileIdsIn(saved),
    expectedTotal: total,
  };
  try {
    const { reference } = await createApplication(values, null, form);
    return { reference, isEmailed };
  } catch (error) {
    const sent = isConverted(error) && (await findQuote(token)).application;
    if (!sent) throw error;
    return { reference: toReference(sent.number), isEmailed };
  }
}

/** Turns a quote into an application at the quoted price. Resolves to the new reference. */
export async function applyForQuote({ token, answers, ...values }) {
  const enquiry = await findQuote(token);
  const choices = await findQuotedChoices(enquiry);
  const saved = enquiry.answers ?? [];
  const application = await createApplication({
    ...values,
    ...choices,
    enquiryId: enquiry.id,
    // Answers that decided the price stay as they are.
    answers: {
      ...toAnswerValues(saved),
      ...answers,
      ...toAnswerValues(saved.filter(({ isPriced }) => isPriced)),
    },
  });
  return application.reference;
}
