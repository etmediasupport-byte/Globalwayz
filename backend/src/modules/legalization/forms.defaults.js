import { randomUUID } from 'node:crypto';
import { stepsSchema } from './forms.schema.js';

const field = (type, key, label, values) => ({ id: randomUUID(), type, key, label, ...values });
const step = (title, fields, values) => ({ id: randomUUID(), title, fields, ...values });

/**
 * What a new form starts with. The migration add_application_drafts made the first form of the
 * website from the same steps. deliveryListId: the option group with the delivery methods.
 */
export const defaultSteps = (deliveryListId = null) =>
  stepsSchema.parse([
    step('Applicant information', [
      field('TEXT', 'full_name', 'Full name', { isRequired: true, saveAs: 'NAME' }),
      field('EMAIL', 'email', 'Email', { isRequired: true, saveAs: 'EMAIL', width: 'HALF' }),
      field('PHONE', 'phone', 'Phone number', { isRequired: true, saveAs: 'PHONE', width: 'HALF' }),
      field('TEXT', 'other_contact', 'Other contact details', {
        helpText: 'Such as a WhatsApp number or a second email address.',
      }),
    ]),
    step('Apostille details', [field('ORDER', 'apostille_details', 'Service and document')]),
    step('Delivery address', [
      field('ADDRESS', 'delivery_address', 'Delivery address', {
        isRequired: true,
        saveAs: 'DELIVERY',
        hasAllPlaces: true,
      }),
      field('SELECT', 'delivery_method', 'Delivery method', {
        isRequired: true,
        optionListId: deliveryListId,
      }),
      field('TEXTAREA', 'special_requirements', 'Special requirements', {
        helpText: 'Anything we should know about your documents or the delivery.',
      }),
    ]),
    step(
      'Documents',
      [
        field('DOCUMENT', 'document_scan', 'Scan of the document', {
          isRequired: true,
          fileTypes: ['PDF', 'JPG', 'PNG'],
          max: '5',
        }),
        field('DOCUMENT', 'passport_copy', 'Copy of your passport', {
          isRequired: true,
          fileTypes: ['PDF', 'JPG', 'PNG'],
        }),
      ],
      { description: 'Only our team can open your files.', isEnabled: false },
    ),
    step('Review and submit', [
      field('REVIEW', 'review', 'Check your application'),
      field(
        'CONSENT',
        'terms',
        'These details are correct, and I accept the price and the terms of the service',
        { isRequired: true },
      ),
      field(
        'CONSENT',
        'data_consent',
        'Globalwayz may use my details and documents to process this application',
        { isRequired: true },
      ),
    ]),
  ]);
