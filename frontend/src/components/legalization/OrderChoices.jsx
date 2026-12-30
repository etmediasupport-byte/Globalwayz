import { toAnswerFields } from '../../utils/answerFields.js';
import { Field } from '../forms/Field.jsx';
import { Button } from '../ui/Button.jsx';
import { PriceChoices } from './PriceChoices.jsx';

export function LoadProblem({ children, onRetry }) {
  return (
    <div role="alert" className="rounded-lg bg-red-50 p-4 text-red-800">
      <p className="font-medium">{children}</p>
      <Button variant="outline" className="mt-3" onClick={() => onRetry()}>
        Try again
      </Button>
    </div>
  );
}

/** A message about the whole form. It can get the focus. */
export const FormProblem = ({ children }) =>
  children ? (
    <p
      role="alert"
      tabIndex={-1}
      data-form-error
      className="rounded-lg bg-red-50 px-4 py-3 font-medium text-red-800"
    >
      {children}
    </p>
  ) : null;

/**
 * Everything to choose for a service: places, speed, translation and its own questions.
 * order: from useOrder. labels and hidden: see PriceChoices.
 */
export function OrderChoices({ slug, order, errors, labels, hidden, setChoices, setAnswer }) {
  const { service, serviceError, reloadService, estimate, quote, lists, choices, fields, answers } = order;
  if (serviceError) {
    return <LoadProblem onRetry={reloadService}>The choices could not be loaded.</LoadProblem>;
  }
  if (!service) {
    return slug ? (
      <p role="status" className="text-muted">
        Loading the choices…
      </p>
    ) : null;
  }
  return (
    <>
      <PriceChoices {...{ lists, choices, setChoices, quote, errors, labels, hidden }} showsSpeedPrices={false} />
      {estimate.isPending && (
        <p role="status" className="text-muted">
          Loading the speeds…
        </p>
      )}
      {estimate.error && (
        <LoadProblem onRetry={estimate.refetch}>The speeds could not be loaded.</LoadProblem>
      )}
      {toAnswerFields(fields).map(({ name, label, kind, inputType, inputMode, options, hint, optional }) => {
        const id = name.slice('answers.'.length);
        const option = options?.find((item) => item.id === answers[id]);
        return (
          <Field
            key={id}
            {...{ label, kind, options, optional, inputMode }}
            hint={option?.description ?? hint}
            type={kind ? undefined : inputType}
            value={answers[id] ?? ''}
            onChange={(value) => setAnswer(id, value)}
            error={errors[name]}
          />
        );
      })}
    </>
  );
}
