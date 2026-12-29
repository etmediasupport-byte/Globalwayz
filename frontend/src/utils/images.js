import { env } from '../config/env.js';

/** Address of an image uploaded in the admin dashboard. */
export const imageUrl = (name) => `${env.apiBaseUrl}/media/${name}`;
