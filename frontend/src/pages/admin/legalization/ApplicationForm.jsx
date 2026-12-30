import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { RecordForm } from '../../../components/forms/RecordForm.jsx';
import { Modal } from '../../../components/modals/Modal.jsx';
import { LoadError } from '../../../components/ui/LoadError.jsx';
import { getFormFields, saveItem } from '../../../services/legalizationService.js';
import { toAnswerFields } from '../../../utils/answerFields.js';
import { withSavedOptions } from '../../../utils/options.js';
import { applicationFields, toAnswerValues, toApplicationValues } from './applicationFields.js';
import { LEGALIZATION_KEY, useReferences, useRefresh } from './useLegalization.js';

/** Pass an application to edit it, or an enquiry to start an application from it. */
export function ApplicationForm({ application, enquiry, onClose }) {
  const refresh = useRefresh();
  const references = useReferences();
  const formFields = useQuery({
    queryKey: [...LEGALIZATION_KEY, 'form-fields'],
    queryFn: getFormFields,
  });
  const error = references.error ?? formFields.error;
  const saved = application ?? enquiry;
  // Everything else is asked in the form template that was filled in.
  const questions = application?.formVersionId
    ? formFields.data?.filter(({ isInCalculator, isPriced }) => isInCalculator || isPriced)
    : formFields.data;

  const values = application
    ? toApplicationValues(application)
    : enquiry && {
        customerName: enquiry.name,
        email: enquiry.email,
        phone: enquiry.phone,
        serviceId: enquiry.serviceId,
        countryId: enquiry.countryId,
        originCountryId: enquiry.originCountryId,
        stateId: enquiry.stateId,
        cityId: enquiry.cityId,
        visaCategoryId: enquiry.visaCategoryId,
        processingOptionId: enquiry.processingOptionId,
        translationOptionId: enquiry.translationOptionId,
        translationPages: enquiry.translationPages,
        documentCount: enquiry.documentCount,
        answers: toAnswerValues(enquiry.answers),
      };

  const save = async (formValues) => {
    const item = await saveItem('applications', application?.id, {
      ...formValues,
      enquiryId: enquiry?.id,
    });
    toast.success(`Saved ${item.reference}`);
    onClose();
    await refresh();
  };

  return (
    <Modal title={application ? `Edit ${application.reference}` : 'Add application'} onClose={onClose}>
      {error && (
        <LoadError
          title="The form could not be loaded"
          error={error}
          onRetry={() => Promise.all([references.refetch(), formFields.refetch()])}
        />
      )}
      {!error && (!references.data || !formFields.data) && <p role="status">Loading…</p>}
      {references.data && formFields.data && (
        <>
          <p className="mb-5 text-muted">
            {enquiry?.total
              ? 'The customer was given a price. It stays the same unless you change a choice that affects it.'
              : 'The price is worked out from these choices when you save.'}
          </p>
          <RecordForm
            fields={[
              ...applicationFields(saved),
              ...toAnswerFields(withSavedOptions(questions, saved?.answers)),
            ]}
            values={values}
            optionsFor={({ options = [] }) =>
              typeof options === 'string' ? references.data[options] : options
            }
            onSave={save}
            onCancel={onClose}
          />
        </>
      )}
    </Modal>
  );
}
