import { useMutation } from '@tanstack/react-query';
import { FileUp, LoaderCircle } from 'lucide-react';
import { useId } from 'react';
import { Modal } from '../../../../components/modals/Modal.jsx';
import { importWordFile } from '../../../../services/cmsService.js';

const MAX_MB = 10;

async function convert(file) {
  if (!/\.docx$/i.test(file.name)) {
    throw new Error('Choose a .docx file. Open older .doc files in Word and save them as .docx first.');
  }
  if (file.size > MAX_MB * 1024 * 1024) throw new Error(`Choose a file of up to ${MAX_MB} MB.`);
  return importWordFile(file);
}

/** onImport({ html, skippedImages }) puts the converted document into the section. */
export function ImportDialog({ onImport, onClose }) {
  const id = useId();
  const { mutate, isPending, error } = useMutation({ mutationFn: convert, onSuccess: onImport });
  const Icon = isPending ? LoaderCircle : FileUp;
  return (
    <Modal title="Import a Word document" onClose={onClose}>
      <p className="text-muted">
        The document replaces the text of this section and becomes a draft you can edit. The text you
        have now stays in the history. Nothing is published yet.
      </p>
      <p className="mt-3 text-muted">
        Headings, lists, tables, links, pictures, colours, sizes and alignment are kept. Page headers
        and footers, text boxes, columns and fonts are not.
      </p>
      <label
        htmlFor={id}
        className="mt-6 flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary/40 p-5 font-semibold hover:bg-mist has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-secondary"
      >
        <Icon aria-hidden="true" className={`size-7 ${isPending ? 'animate-spin' : ''}`} />
        {isPending ? 'Converting…' : `Choose a .docx file, up to ${MAX_MB} MB`}
        <input
          id={id}
          type="file"
          aria-label="Word document"
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          disabled={isPending}
          onChange={(event) => {
            const [file] = event.target.files;
            event.target.value = '';
            if (file) mutate(file);
          }}
          className="sr-only"
        />
      </label>
      {error && (
        <p role="alert" className="mt-4 font-medium text-red-700">
          {error.message}
        </p>
      )}
    </Modal>
  );
}
