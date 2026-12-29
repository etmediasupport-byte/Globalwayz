import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';

export const isEmailConfigured = Boolean(env.SMTP_HOST && env.MAIL_FROM);

let transport;

export async function sendEmail({ to, subject, text }) {
  transport ??= nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    ...(env.SMTP_USER && { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } }),
  });
  await transport.sendMail({ from: env.MAIL_FROM, to, subject, text });
}
