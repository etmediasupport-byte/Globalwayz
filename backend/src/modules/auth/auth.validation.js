import { z } from 'zod';

const email = z.string().trim().toLowerCase().max(191).pipe(z.email('Enter a valid email address'));
// bcrypt ignores everything after 72 bytes.
const fitsBcrypt = (value) => Buffer.byteLength(value) <= 72;

export const loginSchema = z.object({
  email,
  password: z.string().min(1).refine(fitsBcrypt, 'Password is too long'),
});

const newPassword = z
  .string()
  .min(12, 'Use at least 12 characters')
  .refine(fitsBcrypt, 'Password is too long');

export const newCredentialsSchema = z.object({ email, password: newPassword });

const code = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'Enter the 6 digits from the email');

export const codeRequestSchema = z.object({ email });
export const trackingSchema = z.object({ email, code });
export const registrationSchema = z.object({ email, code, password: newPassword });
