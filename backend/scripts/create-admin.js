// Creates the Super Admin, or resets the password if the email already exists.
// Usage: ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run admin:create -w backend
// Add ADMIN_ROLE=STAFF for someone who only works on what is assigned to them.
import { z } from 'zod';
import { disconnectDatabase } from '../src/config/database.js';
import { upsertAdmin } from '../src/modules/auth/auth.repository.js';
import { hashPassword } from '../src/modules/auth/auth.service.js';
import { newCredentialsSchema } from '../src/modules/auth/auth.validation.js';

const schema = newCredentialsSchema.extend({
  role: z.enum(['SUPER_ADMIN', 'STAFF']).default('SUPER_ADMIN'),
});
const input = schema.safeParse({
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
  role: process.env.ADMIN_ROLE,
});

if (!input.success) {
  console.error(z.prettifyError(input.error));
  process.exit(1);
}

try {
  const { email, password, role } = input.data;
  const user = await upsertAdmin({ email, role, passwordHash: await hashPassword(password) });
  console.log(`${role === 'STAFF' ? 'Staff' : 'Super Admin'} ready: ${user.email}`);
} catch (error) {
  console.error(`Could not save the account: ${error.message}`);
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
