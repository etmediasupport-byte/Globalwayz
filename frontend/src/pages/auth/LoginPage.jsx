import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Field } from '../../components/forms/Field.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { HOMES } from '../../constants/homes.js';
import { PATHS } from '../../constants/paths.js';
import { useAuth } from '../../hooks/useAuth.js';
import { usePageMeta } from '../../hooks/usePageMeta.js';

const META = { title: 'Log in | Globalwayz' };

export default function LoginPage() {
  usePageMeta(META);
  const { user, login } = useAuth();
  const { state } = useLocation();
  const [values, setValues] = useState({ email: '', password: '' });
  const [problem, setProblem] = useState(null);
  const [isBusy, setIsBusy] = useState(false);

  if (user) {
    const home = HOMES[user.role];
    // Back to the page that asked for the sign-in, if this person may open it.
    const from = state?.from;
    const canReturn = from?.pathname.startsWith(home);
    return <Navigate to={canReturn ? from : home} replace />;
  }

  const set = (name) => (value) => setValues((current) => ({ ...current, [name]: value }));
  const submit = async (event) => {
    event.preventDefault();
    setIsBusy(true);
    setProblem(null);
    try {
      await login(values);
    } catch (error) {
      setProblem(
        error.code === 'VALIDATION_ERROR' ? 'Enter your email address and password.' : error.message,
      );
      setIsBusy(false);
    }
  };

  return (
    <div className="py-8">
      <h1 className="mb-6 text-2xl font-extrabold text-primary">Log in</h1>
      <form noValidate onSubmit={submit} className="space-y-5">
        <Field
          label="Email address"
          type="email"
          autoComplete="username"
          value={values.email}
          onChange={set('email')}
        />
        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          value={values.password}
          onChange={set('password')}
        />
        {problem && (
          <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 font-medium text-red-800">
            {problem}
          </p>
        )}
        <Button type="submit" disabled={isBusy} className="w-full">
          {isBusy ? 'Please wait…' : 'Log in'}
        </Button>
      </form>
      <ul className="mt-6 space-y-3 border-t border-line pt-5">
        <li>
          <Link to={PATHS.REGISTER} className="font-semibold text-primary underline">
            Create an account, or choose a new password
          </Link>
        </li>
        <li>
          <Link to={PATHS.TRACK} className="font-semibold text-primary underline">
            Track an application without an account
          </Link>
        </li>
      </ul>
    </div>
  );
}
