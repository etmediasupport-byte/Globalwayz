import { useEffect, useRef, useState } from 'react';
import { sendCode } from '../../services/trackingService.js';
import { Field } from '../forms/Field.jsx';
import { Button } from '../ui/Button.jsx';

const errorsOf = ({ details = [], message }) => {
  const errors = Object.fromEntries(
    details.map(({ field, message: text }) => [field.replace(/^body\./, ''), text]),
  );
  return Object.keys(errors).length > 0 ? errors : { form: message };
};

/**
 * Asks for an email address and then for the code that was sent there.
 * onCode({ email, code, password }) must check the code. hasPassword: also asks for a new password.
 */
export function EmailCodeForm({ hasPassword = false, submitLabel, onCode }) {
  const [values, setValues] = useState({ email: '', code: '', password: '' });
  const [sentTo, setSentTo] = useState(null);
  const [errors, setErrors] = useState({});
  const [isBusy, setIsBusy] = useState(false);
  const form = useRef(null);

  // After the first step, people can type the code at once.
  useEffect(() => {
    if (sentTo) form.current.querySelector('input').focus();
  }, [sentTo]);

  const field = (name) => ({
    value: values[name],
    error: errors[name],
    onChange: (value) => {
      setValues((current) => ({ ...current, [name]: value }));
      setErrors((current) => ({ ...current, [name]: undefined, form: undefined }));
    },
  });
  const run = async (action) => {
    setIsBusy(true);
    setErrors({});
    try {
      await action();
    } catch (error) {
      setErrors(errorsOf(error));
    } finally {
      setIsBusy(false);
    }
  };
  const send = () =>
    run(async () => {
      await sendCode(values.email);
      setSentTo(values.email.trim());
    });

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (sentTo) run(() => onCode(values));
        else send();
      }}
      className="space-y-5"
    >
      {sentTo ? (
        <>
          <p role="status">
            We sent a code to <strong className="wrap-anywhere">{sentTo}</strong>. It works for 10
            minutes. If it does not arrive, look in your spam folder.
          </p>
          <Field
            key="code"
            label="Code from the email"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            {...field('code')}
          />
          {hasPassword && (
            <Field
              label="Choose a password"
              type="password"
              autoComplete="new-password"
              hint="At least 12 characters."
              {...field('password')}
            />
          )}
        </>
      ) : (
        <Field key="email" label="Your email address" type="email" autoComplete="email" {...field('email')} />
      )}
      {errors.form && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 font-medium text-red-800">
          {errors.form}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={isBusy}>
          {isBusy ? 'Please wait…' : sentTo ? submitLabel : 'Send me a code'}
        </Button>
        {sentTo && (
          <>
            <Button variant="outline" disabled={isBusy} onClick={send}>
              Send a new code
            </Button>
            <button
              type="button"
              onClick={() => {
                setSentTo(null);
                setErrors({});
                setValues((current) => ({ ...current, code: '' }));
              }}
              className="min-h-11 font-semibold underline"
            >
              Use another email address
            </button>
          </>
        )}
      </div>
    </form>
  );
}
