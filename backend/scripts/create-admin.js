// Creates the Super Admin, or resets the password if the email already exists.
// Usage: ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run admin:create -w backend
import { z } from 'zod';
import { disconnectDatabase } from '../src/config/database.js';
import { upsertAdmin } from '../src/modules/auth/auth.repository.js';
import { hashPassword } from '../src/modules/auth/auth.service.js';
import { newCredentialsSchema } from '../src/modules/auth/auth.validation.js';

const input = newCredentialsSchema.safeParse({
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
});

if (!input.success) {
  console.error(z.prettifyError(input.error));
  process.exit(1);
}

try {
  const { email, password } = input.data;
  const user = await upsertAdmin({ email, passwordHash: await hashPassword(password) });
  console.log(`Super Admin ready: ${user.email}`);
} catch (error) {
  console.error(`Could not save the admin: ${error.message}`);
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
