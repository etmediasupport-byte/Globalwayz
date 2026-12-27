import { LoaderCircle } from 'lucide-react';

export function LoadingScreen() {
  return (
    <div role="status" aria-label="Loading" className="flex min-h-screen items-center justify-center">
      <LoaderCircle className="size-8 animate-spin text-slate-500" aria-hidden="true" />
    </div>
  );
}
