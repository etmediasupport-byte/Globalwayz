import { Button } from './Button.jsx';

export function LoadError({ title, error, onRetry }) {
  return (
    <div role="alert" className="rounded-xl border border-line bg-white p-8 text-center">
      <p className="font-semibold">{title}</p>
      <p className="mt-1.5 text-muted">{error.message}</p>
      <Button onClick={() => onRetry()} className="mt-5">
        Try again
      </Button>
    </div>
  );
}
