const Bar = ({ className }) => <div className={`rounded-lg bg-line ${className}`} />;

/** The outline of a page while it loads, so that nothing jumps when it arrives. */
export function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading the page" className="motion-safe:animate-pulse">
      <div className="mx-auto max-w-6xl px-5 py-5">
        <Bar className="h-5 w-64 max-w-full" />
      </div>
      <div className="bg-mist">
        <div className="mx-auto grid min-h-screen max-w-6xl content-start gap-x-14 gap-y-10 px-5 py-14 lg:grid-cols-[1.45fr_1fr]">
          <div>
            <Bar className="h-5 w-28" />
            <Bar className="mt-5 h-12 w-4/5" />
            <Bar className="mt-6 h-5 w-full" />
            <Bar className="mt-3 h-5 w-3/4" />
            <Bar className="mt-10 aspect-16/9 w-full rounded-2xl" />
          </div>
          <Bar className="h-128 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
