import { FileText, FileUp, ImageUp, LoaderCircle, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { uploadImage, uploadSample } from '../../services/legalizationService.js';
import { imageUrl } from '../../utils/images.js';
import { Button } from '../ui/Button.jsx';

const IMAGES = 'image/jpeg,image/png,image/webp';

/** value: the name of the uploaded image, or empty. isSample: it can also be a PDF. */
export function ImageUpload({
  label,
  value,
  onChange,
  hint,
  error,
  isLabelHidden = false,
  isSample = false,
}) {
  const id = useId();
  const [isUploading, setIsUploading] = useState(false);
  const [problem, setProblem] = useState('');

  const upload = async (event) => {
    const [file] = event.target.files;
    event.target.value = ''; // Lets the same file be chosen again.
    if (!file) return;
    setProblem('');
    setIsUploading(true);
    try {
      onChange(await (isSample ? uploadSample : uploadImage)(file));
    } catch (uploadError) {
      setProblem(uploadError.message);
    } finally {
      setIsUploading(false);
    }
  };

  const Icon = isUploading ? LoaderCircle : isSample ? FileUp : ImageUp;
  const message = problem || error?.message;
  const noun = isSample ? 'file' : 'image';
  return (
    <div>
      {!isLabelHidden && (
        <p className="mb-1.5 font-semibold">
          {label} <span className="font-normal text-muted">(optional)</span>
        </p>
      )}
      {value && isSample && (
        <a
          href={imageUrl(value)}
          target="_blank"
          rel="noreferrer"
          className="mb-3 inline-flex min-h-11 items-center gap-2 font-semibold hover:underline"
        >
          <FileText aria-hidden="true" className="size-5" />
          Open the current file
        </a>
      )}
      {value && !isSample && (
        <img
          src={imageUrl(value)}
          alt={`Current ${label.toLowerCase()}`}
          className="mb-3 max-h-40 max-w-full rounded-lg border border-line"
        />
      )}
      <div className="flex flex-wrap items-center gap-2">
        <label
          htmlFor={id}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-primary/50 px-4 font-semibold hover:bg-mist has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-secondary"
        >
          <Icon aria-hidden="true" className={`size-5 ${isUploading ? 'animate-spin' : ''}`} />
          {isUploading ? 'Uploading…' : value ? `Replace ${noun}` : `Upload ${noun}`}
          <input
            id={id}
            type="file"
            aria-label={label}
            accept={isSample ? `application/pdf,${IMAGES}` : IMAGES}
            disabled={isUploading}
            onChange={upload}
            className="sr-only"
          />
        </label>
        {value && (
          <Button variant="outline" onClick={() => onChange('')}>
            <Trash2 aria-hidden="true" className="size-5" />
            Remove
          </Button>
        )}
      </div>
      {hint && <p className="mt-1.5 text-sm text-muted">{hint}</p>}
      {message && (
        <p role="alert" className="mt-1.5 text-sm font-medium text-red-700">
          {message}
        </p>
      )}
    </div>
  );
}
