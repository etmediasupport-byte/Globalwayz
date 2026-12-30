import { SESSION_COOKIE, TRACKING_COOKIE } from '../config/cookies.js';
import { findProvenEmails } from '../modules/auth/customers.service.js';

/**
 * Sets req.customer.emails: the addresses that this visitor has proven to own, by signing in to a
 * checked account or by entering a code that was sent there. The list can be empty.
 */
export async function identifyCustomer(req, res, next) {
  const { [SESSION_COOKIE]: session, [TRACKING_COOKIE]: tracking } = req.cookies ?? {};
  req.customer = { emails: await findProvenEmails({ session, tracking }) };
  next();
}
