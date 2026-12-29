import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

const BACKEND_ROOT = path.resolve(import.meta.dirname, '../..');

dotenv.config({ path: path.join(BACKEND_ROOT, '.env'), quiet: true });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:5173')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.url()).min(1)),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
  STORAGE_ROOT: z
    .string()
    .min(1)
    .default('./storage')
    .transform((value) => path.resolve(BACKEND_ROOT, value)),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(10),
  // Optional until the database phase; config/database.js fails clearly if it is needed but unset.
  DATABASE_URL: z
    .string()
    .optional()
    .transform((value) => value || undefined),
  // Optional: config/sessionSecret.js creates and stores one when this is unset.
  JWT_ACCESS_SECRET: z
    .string()
    .optional()
    .transform((value) => value || undefined)
    .pipe(z.string().min(32).optional()),
  // Optional: emails are skipped while SMTP_HOST or MAIL_FROM is unset.
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  MAIL_FROM: z.string().optional(),
  DATABASE_POOL_SIZE: z.coerce.number().int().positive().default(5),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // Lists variable names and reasons only, never values.
  throw new Error(`Invalid environment configuration:\n${z.prettifyError(parsed.error)}`);
}

export const env = Object.freeze({
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
});
