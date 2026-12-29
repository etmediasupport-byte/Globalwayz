import { useQuery } from '@tanstack/react-query';
import { getEmailStatus } from '../../../services/legalizationService.js';
import { LEGALIZATION_KEY } from './useLegalization.js';

export function EmailNotice() {
  const { data: isConfigured } = useQuery({
    queryKey: [...LEGALIZATION_KEY, 'email-status'],
    queryFn: getEmailStatus,
  });
  if (isConfigured !== false) return null;
  return (
    <p className="mb-5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3">
      <strong>No emails are being sent.</strong> Add SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD
      and MAIL_FROM to the server’s environment variables first. You can prepare the messages below
      now.
    </p>
  );
}
