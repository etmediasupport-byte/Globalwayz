import { AppError } from '../../utils/AppError.js';
import { toDate, today } from '../../utils/days.js';
import { hashOf, newToken } from '../../utils/secrets.js';
import { WEBSITE } from '../../utils/website.js';
import { saveImage } from '../media/media.upload.js';
import { isEmailOn, notify } from './legalization.notifications.js';
import * as repository from './reviews.repository.js';

/*
 * Reviews by customers. Whoever has the secret link of a completed application can write one review
 * about it, and only such a review is called verified. It waits until an admin approves it.
 */

const VALID_FOR = 90 * 24 * 60 * 60 * 1000;

const alreadySent = () =>
  new AppError(409, 'ALREADY_SENT', 'There is already a review of this application');

/** Makes the secret of a new link. An earlier link stops working. */
export async function createReviewToken({ id, status, archivedAt, review }) {
  if (status.stage !== 'COMPLETED' || archivedAt) {
    throw new AppError(409, 'NOT_COMPLETED', 'Only customers of completed applications can write a review');
  }
  if (review) throw alreadySent();
  const token = newToken();
  await repository.saveReviewToken(id, hashOf(token), new Date(Date.now() + VALID_FOR));
  return token;
}

/** Asks a customer for a review when the application is completed, if the admin turned this on. */
export async function requestReview(application, values) {
  try {
    if (application.review || !(await isEmailOn('REVIEW_REQUEST'))) return;
    const token = await createReviewToken(application);
    // After the #, so that the secret never reaches the logs of a server.
    await notify('REVIEW_REQUEST', application.email, {
      ...values,
      reviewLink: `${WEBSITE}/review#${token}`,
    });
  } catch (error) {
    console.error('The review was not asked for:', error.message);
  }
}

async function findApplication(token) {
  const application = await repository.findReviewedApplication(hashOf(token));
  if (!application) {
    throw new AppError(404, 'LINK_ENDED', 'This link does not work any more. Ask us for a new one.');
  }
  return application;
}

export async function openReview(token) {
  const { customerName, service, country, review } = await findApplication(token);
  return {
    customerName,
    service: service.name,
    country: country?.name ?? null,
    isSent: Boolean(review),
  };
}

/** file: an optional picture of the customer */
export async function sendReview({ token, customerName, rating, text }, file) {
  const application = await findApplication(token);
  if (application.review) throw alreadySent();
  const { id, serviceId, countryId, originCountryId, stateId } = application;
  const image = file ? await saveImage(file.buffer) : null;
  try {
    await repository.createReview({
      applicationId: id,
      serviceId,
      countryId,
      originCountryId,
      stateId,
      customerName,
      rating,
      text,
      image,
      reviewDate: toDate(today()),
    });
  } catch (error) {
    // Sent twice at the same moment.
    if (error.code === 'P2002') throw alreadySent();
    throw error;
  }
}
