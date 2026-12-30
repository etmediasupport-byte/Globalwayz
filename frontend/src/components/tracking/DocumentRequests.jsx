import { useMutation } from '@tanstack/react-query';
import { CircleCheck, FileText, Upload } from 'lucide-react';
import { useRef } from 'react';
import { uploadDocument } from '../../services/trackingService.js';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';

const STATUSES = {
  OPEN: { name: 'Please send this', tone: 'waiting' },
  SENT: { name: 'We are checking it', tone: 'busy' },
  ACCEPTED: { name: 'Accepted', tone: 'good' },
};
const ENDINGS = { PDF: '.pdf', JPG: '.jpg,.jpeg', PNG: '.png', WEBP: '.webp', DOCX: '.docx' };
const MB = 1024 * 1024;

function Request({ applicationId, request, rules, onChanged }) {
  const { id, name, note, status, problem, files } = request;
  const input = useRef(null);
  const upload = useMutation({
    mutationFn: (file) => {
      if (file.size > rules.maxSizeMb * MB) {
        throw new Error(`“${file.name}” is larger than ${rules.maxSizeMb} MB`);
      }
      return uploadDocument(applicationId, id, file);
    },
    onSuccess: onChanged,
  });
  const canUpload = status === 'OPEN' || status === 'SENT';
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold wrap-anywhere">{name}</h3>
        <Badge tone={STATUSES[status].tone}>{STATUSES[status].name}</Badge>
      </div>
      {note && <p className="mt-1 wrap-anywhere whitespace-pre-line text-muted">{note}</p>}
      {problem && (
        <p className="mt-1 font-medium wrap-anywhere text-red-800">
          Please send it again: {problem}
        </p>
      )}
      {files.length > 0 && (
        <ul className="mt-2 space-y-1">
          {files.map((file) => (
            <li key={file.id} className="flex items-start gap-2 wrap-anywhere">
              <FileText aria-hidden="true" className="mt-1 size-4 shrink-0 text-secondary" />
              {file.name}
            </li>
          ))}
        </ul>
      )}
      {canUpload && (
        <>
          <input
            ref={input}
            type="file"
            hidden
            aria-label={`File for ${name}`}
            accept={rules.fileTypes.map((type) => ENDINGS[type]).join(',')}
            onChange={(event) => {
              const [file] = event.target.files;
              event.target.value = ''; // So that the same file can be chosen again.
              if (file) upload.mutate(file);
            }}
          />
          <Button
            variant={status === 'OPEN' ? 'primary' : 'outline'}
            disabled={upload.isPending}
            onClick={() => input.current.click()}
            className="mt-3"
          >
            <Upload aria-hidden="true" className="size-5" />
            {upload.isPending ? 'Uploading…' : files.length > 0 ? 'Send another file' : 'Choose a file'}
          </Button>
          <p className="mt-1.5 text-sm text-muted">
            {rules.fileTypes.join(', ')}, up to {rules.maxSizeMb} MB
          </p>
        </>
      )}
      {upload.error && (
        <p role="alert" className="mt-1.5 font-medium text-red-700">
          {upload.error.message}
        </p>
      )}
    </li>
  );
}

/** onChanged(item) gets the application as it is after an upload. */
export function DocumentRequests({ item, onChanged }) {
  const isDone = item.requests.every(({ status }) => status === 'ACCEPTED');
  return (
    <>
      {isDone && (
        <p className="mb-4 flex items-center gap-2 font-medium">
          <CircleCheck aria-hidden="true" className="size-5 text-green-700" />
          We have everything we asked for.
        </p>
      )}
      <ul className="divide-y divide-line">
        {item.requests.map((request) => (
          <Request
            key={request.id}
            applicationId={item.id}
            request={request}
            rules={item.uploadRules}
            onChanged={onChanged}
          />
        ))}
      </ul>
    </>
  );
}
