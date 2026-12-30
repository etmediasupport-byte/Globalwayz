import { createHash, randomBytes } from 'node:crypto';

/** The secret of a link. Only its hash is saved. */
export const newToken = () => randomBytes(32).toString('base64url');

export const hashOf = (token) => createHash('sha256').update(token).digest('hex');
