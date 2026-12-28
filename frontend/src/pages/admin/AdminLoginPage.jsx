import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import logo from '../../assets/images/logo.webp';
import { PATHS } from '../../constants/paths.js';
import { useAuth } from '../../hooks/useAuth.js';

const schema = z.object({
  email: z.string().trim().pipe(z.email('Enter a valid email address')),
  password: z.string().min(1, 'Enter your password'),
});

const INPUT =
  'h-13 w-full rounded-lg border border-primary/50 bg-white px-4 text-lg transition-colors hover:border-primary aria-invalid:border-red-700';

function FieldError({ id, error }) {
  if (!error) return null;
  return (
    <p id={id} className="mt-2 text-sm font-medium text-red-700">
      {error.message}
    </p>
  );
}

/** Engraved line pattern, like the background printing on a passport page. */
function Guilloche() {
  return (
    <svg
      viewBox="0 0 600 800"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className="absolute inset-0 size-full"
    >
      <g className="stroke-sky-blue/25">
        {Array.from({ length: 36 }, (_, index) => (
          <ellipse
            key={index}
            cx="300"
            cy="400"
            rx="400"
            ry="150"
            transform={`rotate(${index * 5} 300 400)`}
          />
        ))}
      </g>
    </svg>
  );
}

export function AdminLoginPage() {
  const { login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = async (credentials) => {
    try {
      await login(credentials);
    } catch (error) {
      setError('root', { message: error.message });
    }
  };

  const PasswordIcon = showPassword ? EyeOff : Eye;

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <title>Admin sign in | Globalwayz</title>
      <div className="relative hidden items-center justify-center overflow-hidden bg-primary lg:flex">
        <Guilloche />
        <div className="relative mx-8 rounded-2xl bg-white p-10">
          <img src={logo} alt="" width="1200" height="276" className="h-auto w-96" />
        </div>
        <div className="absolute inset-y-0 right-0 w-2 bg-brand" />
      </div>

      <div className="flex flex-col justify-center border-t-6 border-teal px-6 py-12 sm:px-12 lg:border-t-0 lg:px-20">
        <div className="mx-auto w-full max-w-md">
          <img
            src={logo}
            alt="Globalwayz"
            width="1200"
            height="276"
            className="mb-10 h-auto w-64 lg:hidden"
          />
          <h1 className="text-4xl font-extrabold tracking-tight text-primary">Admin sign in</h1>
          <p className="mt-3 text-lg text-muted">For Globalwayz administrators only.</p>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-10 space-y-6">
            <div>
              <label htmlFor="email" className="mb-2 block font-semibold">
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="username"
                aria-invalid={Boolean(errors.email)}
                aria-describedby="email-error"
                className={INPUT}
                {...register('email')}
              />
              <FieldError id="email-error" error={errors.email} />
            </div>

            <div>
              <label htmlFor="password" className="mb-2 block font-semibold">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby="password-error"
                  className={`${INPUT} pr-14`}
                  {...register('password')}
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((shown) => !shown)}
                  className="absolute inset-y-0 right-0 flex w-13 items-center justify-center rounded-lg text-primary"
                >
                  <PasswordIcon aria-hidden="true" className="size-5" />
                </button>
              </div>
              <FieldError id="password-error" error={errors.password} />
            </div>

            {errors.root && (
              <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 font-medium text-red-800">
                {errors.root.message}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="h-13 w-full rounded-lg bg-primary text-lg font-semibold text-white transition-colors hover:bg-secondary disabled:opacity-70"
            >
              {isSubmitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <Link
            to={PATHS.HOME}
            className="mt-8 inline-block font-medium text-primary hover:underline"
          >
            Back to the website
          </Link>
        </div>
      </div>
    </main>
  );
}
