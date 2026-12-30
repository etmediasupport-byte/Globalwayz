import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { SESSION_HOURS } from '../../config/cookies.js';
import { getSessionSecret } from '../../config/sessionSecret.js';
import { AppError } from '../../utils/AppError.js';
import * as authRepository from './auth.repository.js';

const BCRYPT_ROUNDS = 12;
const ALGORITHM = 'HS256';

// Compared against when the email is unknown, so response time does not reveal which emails exist.
const decoyHash = bcrypt.hash('decoy', BCRYPT_ROUNDS);

const toPublicUser = ({ id, email, role }) => ({ id, email, role });

export const hashPassword = (password) => bcrypt.hash(password, BCRYPT_ROUNDS);

export async function login({ email, password }) {
  const user = await authRepository.findUserByEmail(email);
  const matches = await bcrypt.compare(password, user?.passwordHash ?? (await decoyHash));

  if (!user || !matches || !user.isActive) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'The email or password is incorrect');
  }

  return startSession(user);
}

export async function startSession(user) {
  await authRepository.recordLogin(user.id);
  const token = jwt.sign({ version: user.sessionVersion }, getSessionSecret(), {
    algorithm: ALGORITHM,
    subject: user.id,
    expiresIn: `${SESSION_HOURS}h`,
  });
  return { token, user: toPublicUser(user) };
}

/** Returns the signed-in user, or null if the session is missing, invalid or revoked. */
export async function getSessionUser(token) {
  const user = await findSessionUser(token);
  return user && toPublicUser(user);
}

/** The same with every column, for use on the server only. */
export async function findSessionUser(token) {
  if (!token) return null;

  let payload;
  try {
    payload = jwt.verify(token, getSessionSecret(), { algorithms: [ALGORITHM] });
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) return null;
    throw error;
  }

  const user = await authRepository.findUserById(payload.sub);
  if (!user?.isActive || user.sessionVersion !== payload.version) return null;
  return user;
}
