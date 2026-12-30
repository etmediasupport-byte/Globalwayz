import { useEffect, useRef, useState } from 'react';
import { FormRenderer } from '../../../components/formRenderer/FormRenderer.jsx';
import { OrderStep } from '../../../components/legalization/OrderStep.jsx';
import { isSameOrder } from '../../../components/legalization/quoteForm.js';
import { ReviewStep } from '../../../components/legalization/ReviewStep.jsx';
import { CopyButton } from '../../../components/ui/CopyButton.jsx';
import {
  changeQuoteChoices,
  saveFormDraft,
  submitForm,
  uploadFormFile,
} from '../../../services/formsService.js';
import { formatDate } from '../../../utils/dates.js';
import { createFormSaver } from './formSaver.js';
import { orderRows } from './orderRows.js';
import { QuoteSummary } from './QuoteSummary.jsx';

const SAVE_TEXT = {
  start: 'Your answers are saved while you fill in the form.',
  unsaved: 'Saving soon…',
  saving: 'Saving…',
  saved: 'Your answers are saved.',
  failed: 'Your last answers are not saved yet. Check your connection and keep this page open.',
};
/** The form has to be opened again after these. */
const OUTDATED = ['FORM_CHANGED', 'CONVERTED', 'QUOTE_NOT_FOUND'];

/** Resolves to whether the error means that the form had to be opened again. */
async function reopenAfter({ code }, saver, onReopen) {
  if (!OUTDATED.includes(code)) return false;
  saver.forget();
  await onReopen();
  return true;
}

/** One page at first, when a translation is chosen. */
const startingOrder = ({ order, draft }) => {
  const { choices, ...rest } = draft?.order ?? order;
  const translationPages = Number(choices.translationPages) > 0 ? choices.translationPages : '1';
  return { ...rest, choices: { ...choices, translationPages } };
};

/**
 * The form that was made for the service and places in the form builder.
 *
 * data: from openQuote. isAfterOrder: starts after the step with the choices.
 * onReopen(data) replaces the form after the choices were changed, and without data loads it again.
 * onSent({ reference, isEmailed, order }) ends it.
 */
export function TemplateForm({ token, data, isAfterOrder, onReopen, onSent }) {
  const { form, draft, reference, expiresAt } = data;
  const formVersionId = form.versionId;
  const orderStep = useRef(null);
  const [order, setOrder] = useState(() => startingOrder(data));
  const [quote, setQuote] = useState(data.quote);
  const [isReview, setIsReview] = useState(false);
  const [status, setStatus] = useState('start');
  // What is sent with the next save. It must not wait for the next render.
  const latest = useRef({
    stepId: draft?.stepId ?? null,
    answers: draft?.answers ?? {},
    order: draft?.order ?? null,
  });

  const [saver] = useState(() => {
    const created = createFormSaver({
      send: async (values) => {
        const saved = await saveFormDraft({ token, formVersionId, ...values });
        setQuote(saved.quote);
      },
      onStatus: setStatus,
      onError: (error) =>
        reopenAfter(error, created, onReopen).catch(() => setStatus('failed')),
    });
    return created;
  });
  useEffect(
    () => () => {
      saver.flush();
    },
    [saver],
  );
  const isSaved = !['unsaved', 'saving', 'failed'].includes(status);
  useEffect(() => {
    if (isSaved) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isSaved]);

  const keep = (change) => {
    latest.current = { ...latest.current, ...change };
    saver.touch(latest.current);
  };

  /** The answers are saved and checked on the server before the next step, and the choices priced. */
  const next = async (step, answers) => {
    const hasOrder = step.fields.some(({ type }) => type === 'ORDER');
    const chosen = hasOrder && orderStep.current.read();
    if (hasOrder && !chosen) return false;
    latest.current = { ...latest.current, answers, stepId: step.id };
    try {
      await saver.save({ ...latest.current, checkStepId: step.id });
    } catch (error) {
      if (await reopenAfter(error, saver, onReopen)) return false;
      throw error;
    }
    if (!hasOrder || isSameOrder(chosen, data.order)) return true;
    try {
      const changed = await changeQuoteChoices({ token, order: chosen });
      saver.forget();
      onReopen(changed);
    } catch (error) {
      if (!(await reopenAfter(error, saver, onReopen))) orderStep.current.refuse(error);
    }
    return false;
  };

  const submit = async (answers) => {
    try {
      const sent = await submitForm({ token, formVersionId, answers, total: quote.total ?? null });
      saver.forget();
      onSent({ ...sent, order: { data, quote } });
    } catch (error) {
      if (await reopenAfter(error, saver, onReopen)) return;
      // Shows the new price, to be accepted by sending it again.
      if (error.code === 'PRICE_CHANGED') await saver.save(latest.current).catch(() => {});
      throw error;
    }
  };

  return (
    <div className={isReview ? 'mx-auto max-w-3xl' : 'grid items-start gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]'}>
      <div className="rounded-xl border border-line bg-white p-5 sm:p-7">
        <FormRenderer
          form={form}
          draft={draft}
          isAfterOrder={isAfterOrder}
          files={Object.fromEntries(data.files.map((file) => [file.id, file]))}
          submitLabel="Send application"
          renderOrder={(field) => (
            <OrderStep
              ref={orderStep}
              field={field}
              steps={form.steps}
              value={order}
              onChange={(value) => {
                setOrder(value);
                keep({ order: value });
              }}
            />
          )}
          renderReview={(field, entered) => (
            <ReviewStep {...{ field, form, quote }} orderRows={orderRows(data)} {...entered} />
          )}
          onChange={keep}
          onReview={setIsReview}
          onNext={next}
          onUpload={(field, file) => uploadFormFile({ token, formVersionId, fieldId: field.id }, file)}
          onSubmit={submit}
        />
        <div className="mt-6 border-t border-line pt-4 text-sm text-muted">
          <p role="status" className={status === 'failed' ? 'font-medium text-red-800' : ''}>
            {SAVE_TEXT[status]}
          </p>
          <p className="mt-1">
            You can continue until {formatDate(expiresAt)} with your private link. Do not share it,
            because it shows your details.
          </p>
          <CopyButton className="mt-3" text={window.location.href}>
            Copy private link
          </CopyButton>
        </div>
      </div>
      {!isReview && <QuoteSummary data={{ ...data, reference }} quote={quote} />}
    </div>
  );
}
