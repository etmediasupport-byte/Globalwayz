import { z } from 'zod';

const email = z.string().trim().toLowerCase().max(191).pipe(z.email());
// bcrypt ignores everything after 72 bytes.
const fitsBcrypt = (value) => Buffer.byteLength(value) <= 72;

export const loginSchema = z.object({
  email,
  password: z.string().min(1).refine(fitsBcrypt, 'Password is too long'),
});

export const newCredentialsSchema = z.object({
  email,
  password: z.string().min(12).refine(fitsBcrypt, 'Password is too long'),
});
