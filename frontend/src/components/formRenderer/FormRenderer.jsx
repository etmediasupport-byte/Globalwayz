import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { arrangeForm, isBlock, isFile, problemsOf } from '../../utils/formRules.js';
import { Button } from '../ui/Button.jsx';
import { FormField } from './FormField.jsx';
import { emptyValue, startingValues, today } from './formState.js';

const WIDTHS = { FULL: '@lg:col-span-6', HALF: '@lg:col-span-3', THIRD: '@lg:col-span-2' };

/** Messages are kept by field id, or for a part of an address by "id.city". */
const idOf = (name) => name.split('.')[0];
const errorsOf = (errors, id) =>
  Object.fromEntries(
    Object.entries(errors)
      .filter(([name]) => idOf(name) === id)
      .map(([name, message]) => [name.slice(id.length + 1), message]),
  );
const hasProblems = (errors) => Object.keys(errors).length > 0;

/** What is shown. Fixed fields were answered in the quote, where changing them changes the price. */
function visibleSteps(form, values) {
  const { steps, values: answers } = arrangeForm(form, values);
  return {
    answers,
    steps: steps
      .map((step) => ({ ...step, fields: step.fields.filter(({ isFixed }) => !isFixed) }))
      .filter(({ fields }) => fields.length > 0),
  };
}
function stepAfterOrder(steps) {
  const index = steps.findIndex(({ fields }) => fields.some(({ type }) => type === 'ORDER'));
  return steps[index + 1]?.id;
}

/** The answers with the fields that were left empty, so that they do not get a default value again. */
const entered = (steps, answers) =>
  Object.fromEntries(
    steps
      .flatMap(({ fields }) => fields)
      .filter((field) => !isBlock(field))
      .map((field) => [field.id, answers[field.id] ?? emptyValue(field)]),
  );

const checkStep = ({ fields }, answers) =>
  Object.fromEntries(
    fields.filter((field) => !isBlock(field)).flatMap((field) =>
      problemsOf(field, answers[field.id], today()).map(([part, message]) => [
        field.id + part,
        message,
      ]),
    ),
  );

/**
 * A form made in the form builder, one step at a time.
 *
 * form:       what the API prepared: { steps, countries, states, fixedOptionIds, values }
 * draft:      { answers, stepId } entered before. isAfterOrder: starts after the step with the
 *             order instead
 * files:      { name, size } by id, of files in form.values or the draft
 * renderOrder(field) and renderReview(field, { steps, answers, files, onEdit }) draw the parts that
 *             are no questions
 * onChange({ answers, stepId }) tells what is entered so far
 * onReview(isOpen) tells whether the step with the overview is open, also at the start
 * onNext(step, answers) is asked before the next step. false stays, and a refused request is shown
 *             like one of onSubmit.
 * onUpload(field, file) resolves to { id, name, size }
 * onSubmit(answers) sends the answers by field id. Messages of a refused request are shown at the
 *             fields they are about.
 */
export function FormRenderer({
  form,
  draft,
  isAfterOrder = false,
  files: savedFiles = {},
  submitLabel = 'Send',
  renderOrder,
  renderReview,
  onChange,
  onReview,
  onNext,
  onUpload,
  onSubmit,
}) {
  const [values, setValues] = useState(() => startingValues(form, draft?.answers));
  const [files, setFiles] = useState(savedFiles);
  const [stepId, setStepId] = useState(() =>
    isAfterOrder ? stepAfterOrder(visibleSteps(form, values).steps) : draft?.stepId,
  );
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [isSending, setIsSending] = useState(false);
  const [uploads, setUploads] = useState(0);
  const [focusOn, setFocusOn] = useState(isAfterOrder ? { target: 'step' } : null); // { target: 'step' | 'problem' }
  const root = useRef(null);

  const { steps, answers } = visibleSteps(form, values);
  const index = Math.max(0, steps.findIndex(({ id }) => id === stepId));
  const step = steps[index] ?? { fields: [] };
  const isLast = index >= steps.length - 1;

  const isReview = step.fields.some(({ type }) => type === 'REVIEW');

  // Tells about changes, but not about how it starts.
  const told = useRef({ values, stepId });
  const tell = useEffectEvent(() =>
    onChange?.({ answers: entered(steps, answers), stepId: step.id }),
  );
  const tellReview = useEffectEvent((isOpen) => onReview?.(isOpen));
  // Before the browser draws, so that the page around it does not jump.
  useLayoutEffect(() => tellReview(isReview), [isReview]);
  useEffect(() => {
    if (told.current.values === values && told.current.stepId === stepId) return;
    told.current = { values, stepId };
    tell();
  }, [values, stepId]);

  useEffect(() => {
    if (!focusOn) return;
    const find = (selector) => root.current.querySelector(selector);
    if (focusOn.target === 'step') {
      root.current.scrollIntoView?.({ block: 'start' });
      find('h2')?.focus({ preventScroll: true });
      return;
    }
    const problem = '[data-problem="true"]';
    (
      find(`${problem} [aria-invalid="true"]`) ??
      find(`${problem} :is(input:not([hidden]), select, textarea, button)`)
    )?.focus();
  }, [focusOn]);

  const goTo = (next) => {
    setStepId(next.id);
    setErrors({});
    setFormError(null);
    setFocusOn({ target: 'step' });
  };
  const showProblems = (problems, at) => {
    setStepId(at.id);
    setErrors(problems);
    setFocusOn({ target: 'problem' });
  };
  /** next: the new value, or a function of the current one. */
  const change = (id, next) => {
    setValues((current) => ({
      ...current,
      [id]: typeof next === 'function' ? next(current[id]) : next,
    }));
    setErrors((current) =>
      Object.fromEntries(Object.entries(current).filter(([name]) => idOf(name) !== id)),
    );
  };

  const showRefusal = (error) => {
    const problems = (error.details ?? []).map(({ field, message }) => [
      field.replace(/^body\.(answers\.)?/, ''),
      message,
    ]);
    const isIn = (item) => ([name]) => item.fields.some(({ id }) => id === idOf(name));
    const at = steps.find((item) => problems.some(isIn(item)));
    const other = problems.find((problem) => !steps.some((item) => isIn(item)(problem)));
    if (at) showProblems(Object.fromEntries(problems), at);
    if (other || !at) setFormError(other?.[1] ?? error.message);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (isSending || uploads > 0) return;
    setFormError(null);
    // Going back and changing an answer can leave a problem in an earlier step.
    const toCheck = isLast ? steps : [step];
    const wrong = toCheck.find((item) => hasProblems(checkStep(item, answers)));
    if (wrong) {
      showProblems(checkStep(wrong, answers), wrong);
      return;
    }
    setIsSending(true);
    try {
      if (isLast) await onSubmit(answers);
      else if ((await onNext?.(step, entered(steps, answers))) !== false) goTo(steps[index + 1]);
    } catch (error) {
      showRefusal(error);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <form ref={root} onSubmit={submit} noValidate className="@container scroll-mt-24">
      {steps.length > 1 && (
        <div className="mb-5">
          <p className="mb-2 font-medium text-muted">
            Step {index + 1} of {steps.length}
          </p>
          <ol className="flex gap-1.5">
            {steps.map(({ id, title }, at) => (
              <li key={id} aria-current={at === index ? 'step' : undefined} className="min-w-0 flex-1">
                <div
                  className={`h-1.5 rounded-full transition-colors ${at <= index ? 'bg-primary' : 'bg-mist'}`}
                />
                <span
                  className={`mt-1.5 hidden text-sm @lg:block ${at === index ? 'font-semibold' : 'text-muted'}`}
                >
                  {title}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
      <h2 tabIndex={-1} className="text-xl font-bold outline-none">
        {step.title}
      </h2>
      {step.description && (
        <p className="mt-1.5 whitespace-pre-line text-muted">{step.description}</p>
      )}
      <div className="mt-5 grid grid-cols-1 gap-x-4 gap-y-5 @lg:grid-cols-6">
        {step.fields.map((field) => {
          const { id, width } = field;
          const own = errorsOf(errors, id);
          if (isBlock(field)) {
            return (
              <div key={id} className="min-w-0 @lg:col-span-6">
                {field.type === 'ORDER'
                  ? renderOrder?.(field)
                  : renderReview?.(field, { steps, answers, files, onEdit: goTo })}
              </div>
            );
          }
          return (
            <div key={id} data-problem={hasProblems(own)} className={`min-w-0 ${WIDTHS[width]}`}>
              <FormField
                field={field}
                // An option that is no longer offered must not look chosen.
                value={field.options ? (answers[id] ?? emptyValue(field)) : values[id]}
                errors={own}
                countries={form.countries}
                states={form.states}
                onChange={(next) => change(id, next)}
                {...(isFile(field) && {
                  files,
                  onUpload,
                  onUploaded: ({ id: fileId, name, size }) => {
                    setFiles((current) => ({ ...current, [fileId]: { name, size } }));
                    change(id, (ids) => [...ids, fileId]);
                  },
                  onBusy: (isBusy) => setUploads((count) => count + (isBusy ? 1 : -1)),
                })}
              />
            </div>
          );
        })}
      </div>
      {formError && (
        <p role="alert" className="mt-5 rounded-lg bg-red-50 px-4 py-3 font-medium text-red-800">
          {formError}
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-between gap-3 border-t border-line pt-5">
        {index > 0 && (
          <Button
            variant="outline"
            disabled={isSending || uploads > 0}
            onClick={() => goTo(steps[index - 1])}
          >
            <ArrowLeft aria-hidden="true" className="size-5" />
            Previous
          </Button>
        )}
        <Button type="submit" className="ml-auto" disabled={isSending || uploads > 0}>
          {isSending ? 'Please wait…' : isLast ? submitLabel : 'Next'}
          {!isLast && <ArrowRight aria-hidden="true" className="size-5" />}
        </Button>
      </div>
    </form>
  );
}
