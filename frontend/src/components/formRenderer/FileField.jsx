import { FileText, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '../ui/Button.jsx';
import { IconButton } from '../ui/IconButton.jsx';
import { Group } from './Group.jsx';

const ENDINGS = { PDF: '.pdf', JPG: '.jpg,.jpeg', PNG: '.png', WEBP: '.webp', DOCX: '.docx' };
const MB = 1024 * 1024;
const sizeText = (size) =>
  size < MB ? `${Math.max(1, Math.round(size / 1024))} KB` : `${(size / MB).toFixed(1)} MB`;

const limitsText = ({ fileTypes, maxSizeMb }, most) =>
  [
    fileTypes.join(', '),
    maxSizeMb > 0 && `up to ${maxSizeMb} MB${most > 1 ? ' each' : ''}`,
    most > 1 && `up to ${most} files`,
  ]
    .filter(Boolean)
    .join(', ');

/**
 * Files are uploaded as soon as they are chosen. The value is a list of their ids, and files has
 * { name, size } by id. onUploaded(file) adds one to both.
 */
export function FileField({ field, value, files, error, onChange, onUpload, onUploaded, onBusy }) {
  const input = useRef(null);
  const [uploading, setUploading] = useState(null); // The name of the file.
  const [problem, setProblem] = useState(null);
  const most = Number(field.max) || 1;
  const left = most - value.length;

  const add = async (chosen) => {
    setProblem(null);
    onBusy(true);
    try {
      for (const file of chosen.slice(0, left)) {
        if (field.maxSizeMb > 0 && file.size > field.maxSizeMb * MB) {
          throw new Error(`“${file.name}” is larger than ${field.maxSizeMb} MB`);
        }
        setUploading(file.name);
        onUploaded(await onUpload(field, file));
      }
      if (chosen.length > left) setProblem(`You can add up to ${most} files`);
    } catch (uploadError) {
      setProblem(uploadError.message);
    } finally {
      setUploading(null);
      onBusy(false);
    }
  };

  return (
    <Group field={field} error={problem ?? error}>
      {value.length > 0 && (
        <ul className="mb-3 space-y-2">
          {value.map((id) => {
            const { name = 'File', size } = files[id] ?? {};
            return (
              <li
                key={id}
                className="flex items-center gap-3 rounded-lg border border-line py-1 pr-1 pl-3"
              >
                <FileText aria-hidden="true" className="size-5 shrink-0 text-secondary" />
                <span className="min-w-0 flex-1 wrap-anywhere">
                  {name}
                  {size && <span className="text-muted"> ({sizeText(size)})</span>}
                </span>
                <IconButton
                  label={`Remove ${name}`}
                  icon={Trash2}
                  disabled={Boolean(uploading)}
                  onClick={() => {
                    setProblem(null);
                    onChange(value.filter((other) => other !== id));
                  }}
                />
              </li>
            );
          })}
        </ul>
      )}
      {left > 0 && (
        <>
          <input
            ref={input}
            type="file"
            hidden
            aria-label={field.label}
            multiple={left > 1}
            accept={field.fileTypes.map((type) => ENDINGS[type]).join(',')}
            onChange={(event) => {
              const chosen = [...event.target.files];
              event.target.value = ''; // So that the same file can be chosen again.
              if (chosen.length > 0) add(chosen);
            }}
          />
          <Button
            variant="outline"
            className="max-w-full"
            disabled={Boolean(uploading)}
            onClick={() => input.current.click()}
          >
            <Upload aria-hidden="true" className="size-5 shrink-0" />
            {uploading ? 'Uploading…' : value.length > 0 ? 'Add another file' : 'Choose a file'}
          </Button>
          <p className="mt-1.5 text-sm text-muted">{limitsText(field, most)}</p>
        </>
      )}
      <p role="status" className="sr-only">
        {uploading && `Uploading ${uploading}`}
      </p>
    </Group>
  );
}
