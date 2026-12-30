import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { TRACKING_HOURS } from '../../config/cookies.js';
import { getSessionSecret } from '../../config/sessionSecret.js';
import { ROLES } from '../../constants/roles.js';
import { isEmailConfigured, sendEmail } from '../../integrations/email/mailer.js';
import { AppError } from '../../utils/AppError.js';
import * as repository from './auth.repository.js';
import { findSessionUser, hashPassword, startSession } from './auth.service.js';

/*
 * Customers prove that an email address is theirs with a code that is sent to it. With that they
 * can follow their applications, or make an account. No answer tells whether anyone has an account
 * or an application, until the code was entered.
 */

const VALID_FOR = 10 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const CODES_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;
const TRACKING = 'tracking';

const hashOf = (email, code) =>
  createHmac('sha256', getSessionSecret()).update(`${email}:${code}`).digest('hex');

export async function sendCode(email) {
  if (!isEmailConfigured) {
    throw new AppError(503, 'EMAIL_OFF', 'We cannot send emails at the moment. Please contact us.');
  }
  if ((await repository.countCodes(email, new Date(Date.now() - HOUR))) >= CODES_PER_HOUR) {
    throw new AppError(429, 'TOO_MANY_CODES', 'Too many codes were sent. Try again in an hour.');
  }
  const code = String(randomInt(1_000_000)).padStart(6, '0');
  await repository.saveCode({
    email,
    codeHash: hashOf(email, code),
    expiresAt: new Date(Date.now() + VALID_FOR),
  });
  try {
    await sendEmail({
      to: email,
      subject: `${code} is your Globalwayz code`,
      text: `Your code is ${code}. It works for 10 minutes.\n\nNobody from Globalwayz will ever ask you for it. If you did not ask for a code, you can ignore this email.\n\nGlobalwayz`,
    });
  } catch (error) {
    console.error(`A code was not sent: ${error.message}`);
    throw new AppError(502, 'EMAIL_FAILED', 'The email could not be sent. Please try again.');
  }
}

/** Throws when the code is not the last one sent to the address. A code works once. */
async function useCode(email, code) {
  const wrong = new AppError(422, 'WRONG_CODE', 'Validation failed', [
    { field: 'body.code', message: 'This code is wrong or too old. Check it, or ask for a new one.' },
  ]);
  const saved = await repository.findLastCode(email);
  // Counted before it is compared, so that many guesses at the same moment are counted too.
  if (!saved || !(await repository.countAttempt(saved.id, MAX_ATTEMPTS))) throw wrong;
  const isRight = timingSafeEqual(Buffer.from(saved.codeHash), Buffer.from(hashOf(email, code)));
  if (!isRight || !(await repository.endCode(saved.id))) throw wrong;
}

/** Resolves to the value of a cookie that proves the address for a few hours. */
export async function startTracking({ email, code }) {
  await useCode(email, code);
  await repository.verifyCustomer(email);
  return jwt.sign({ email }, getSessionSecret(), {
    algorithm: 'HS256',
    audience: TRACKING,
    subject: TRACKING,
    expiresIn: `${TRACKING_HOURS}h`,
  });
}

function trackedEmail(token) {
  try {
    return jwt.verify(token, getSessionSecret(), { algorithms: ['HS256'], audience: TRACKING }).email;
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) return null;
    throw error;
  }
}

/** session and tracking: the values of the cookies. */
export async function findProvenEmails({ session, tracking }) {
  const user = await findSessionUser(session);
  const isCustomer = user?.role === ROLES.CUSTOMER && user.emailVerifiedAt;
  const emails = [isCustomer && user.email, tracking && trackedEmail(tracking)].filter(Boolean);
  return [...new Set(emails)];
}

/** Makes an account, or gives an existing one a new password. Both sign the customer in. */
export async function register({ email, code, password }) {
  await useCode(email, code);
  const user = await repository.findUserByEmail(email);
  if (user && (user.role !== ROLES.CUSTOMER || !user.isActive)) {
    throw new AppError(409, 'NOT_A_CUSTOMER', 'This email address cannot be used here');
  }
  return startSession(
    await repository.saveCustomer({ email, passwordHash: await hashPassword(password) }),
  );
}
