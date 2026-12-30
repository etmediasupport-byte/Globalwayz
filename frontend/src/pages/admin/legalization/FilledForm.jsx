import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { FormRenderer } from '../../../components/formRenderer/FormRenderer.jsx';
import { Modal } from '../../../components/modals/Modal.jsx';
import { DetailList } from '../../../components/ui/DetailList.jsx';
import { LoadError } from '../../../components/ui/LoadError.jsx';
import {
  applicationFileUrl,
  getApplicationForm,
  saveApplicationForm,
  uploadApplicationFile,
} from '../../../services/formsService.js';
import { formatDate } from '../../../utils/dates.js';
import { isFile } from '../../../utils/formRules.js';
import { useRefresh } from './useLegalization.js';

const filesOf = (answers) => (answers ?? []).filter(isFile).flatMap(({ value }) => value);

const Files = ({ applicationId, files }) => (
  <ul className="space-y-1">
    {files.map(({ id, name }) => (
      <li key={id}>
        <a
          href={applicationFileUrl(applicationId, id)}
          className="inline-flex items-start gap-2 underline"
        >
          <Download aria-hidden="true" className="mt-1 size-4 shrink-0" />
          {name}
        </a>
      </li>
    ))}
  </ul>
);

function valueOf(applicationId, answer) {
  if (isFile(answer)) return <Files applicationId={applicationId} files={answer.value} />;
  if (answer.type === 'DATE') return formatDate(answer.value);
  return answer.text ?? answer.value;
}

/** What was entered in a form template, as it was at that time. */
export function FilledForm({ application: { id, formVersion, formAnswers } }) {
  if (!formVersion) return null;
  const steps = Map.groupBy(formAnswers ?? [], ({ step }) => step);
  return (
    <section className="mt-6 border-t border-line pt-5">
      <h3 className="text-lg font-bold">Application form</h3>
      <p className="mb-3 text-muted">
        {formVersion.template.name}, version {formVersion.number}
      </p>
      {[...steps].map(([title, answers]) => (
        <div key={title} className="mb-4">
          <h4 className="font-bold">{title}</h4>
          <DetailList rows={answers.map((answer) => [answer.label, valueOf(id, answer)])} />
        </div>
      ))}
    </section>
  );
}

/** Lets staff fill in the form of an application, or change it in the version it was filled in with. */
export function FilledFormDialog({ application, onClose }) {
  const { id, reference, formAnswers } = application;
  const refresh = useRefresh();
  const { data, error, refetch } = useQuery({
    // Not one of the legalization queries, because loading it again would restart the form.
    queryKey: ['application-form', id],
    queryFn: ({ signal }) => getApplicationForm(id, { signal }),
    staleTime: Infinity,
    gcTime: 0,
  });
  return (
    <Modal title={`Form of ${reference}`} onClose={onClose}>
      {error && <LoadError title="The form could not be loaded" error={error} onRetry={refetch} />}
      {!error && data === undefined && <p role="status">Loading…</p>}
      {data === null && (
        <p className="text-muted">
          No published form is used for this service and these places. Make one in the Application Form
          Builder.
        </p>
      )}
      {data && (
        <FormRenderer
          form={data}
          files={Object.fromEntries(filesOf(formAnswers).map((file) => [file.id, file]))}
          submitLabel="Save"
          onUpload={(field, file) =>
            uploadApplicationFile(id, { formVersionId: data.versionId, fieldId: field.id }, file)
          }
          onSubmit={async (answers) => {
            await saveApplicationForm(id, { formVersionId: data.versionId, answers });
            toast.success(`Saved ${reference}`);
            onClose();
            await refresh();
          }}
        />
      )}
    </Modal>
  );
}
