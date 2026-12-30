import { Link, Navigate } from 'react-router-dom';
import { EmailCodeForm } from '../../components/tracking/EmailCodeForm.jsx';
import { HOMES } from '../../constants/homes.js';
import { PATHS } from '../../constants/paths.js';
import { useAuth } from '../../hooks/useAuth.js';
import { usePageMeta } from '../../hooks/usePageMeta.js';

const META = { title: 'Your account | Globalwayz' };

/** Also for customers who forgot their password, because the code proves who they are. */
export default function RegisterPage() {
  usePageMeta(META);
  const { user, register } = useAuth();
  if (user) return <Navigate to={HOMES[user.role]} replace />;
  return (
    <div className="py-8">
      <h1 className="mb-2 text-2xl font-extrabold text-primary">Your account</h1>
      <p className="mb-6 text-muted">
        Create an account to follow your quotations and applications. If you have one and forgot your
        password, you can choose a new one here.
      </p>
      <EmailCodeForm hasPassword submitLabel="Save and log in" onCode={register} />
      <p className="mt-6 border-t border-line pt-5">
        <Link to={PATHS.LOGIN} className="font-semibold text-primary underline">
          Log in with your password
        </Link>
      </p>
    </div>
  );
}
