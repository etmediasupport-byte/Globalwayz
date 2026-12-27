import { z } from 'zod';

const envSchema = z.object({
  VITE_API_BASE_URL: z.string().min(1).default('/api/v1'),
  VITE_SOCKET_URL: z.string().min(1).default('/'),
});

const values = envSchema.parse(import.meta.env);

export const env = Object.freeze({
  apiBaseUrl: values.VITE_API_BASE_URL,
  socketUrl: values.VITE_SOCKET_URL,
});
