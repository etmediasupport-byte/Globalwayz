import { isEmailConfigured, sendEmail } from '../../integrations/email/mailer.js';
import * as repository from './legalization.repository.js';

/** Replaces {{name}} with values.name. Unknown or empty values become nothing. */
export const fillTemplate = (template, values) =>
  template.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key) =>
    Object.hasOwn(values, key) ? String(values[key] ?? '') : '',
  );

/** Emails to your own team, whose address is part of the setting. */
const TO_TEAM = ['ENQUIRY_TEAM', 'APPLICATION_TEAM', 'CUSTOMER_NEWS'];
export const isToTeam = (event) => TO_TEAM.includes(event);

/** Whether customers can be told to expect the email. */
export async function isEmailOn(event) {
  return isEmailConfigured && Boolean(await repository.findActiveNotification(event));
}

/**
 * Sends the email for an event if the admin has turned it on. It never fails the request that
 * caused it: problems are only logged.
 */
export async function notify(event, customerEmail, values) {
  if (!isEmailConfigured) return;
  try {
    const setting = await repository.findActiveNotification(event);
    if (!setting) return;
    await sendEmail({
      to: isToTeam(event) ? setting.recipient : customerEmail,
      subject: fillTemplate(setting.subject, values),
      text: fillTemplate(setting.body, values).trim(),
    });
  } catch (error) {
    console.error(`The ${event} email was not sent: ${error.message}`);
  }
}
