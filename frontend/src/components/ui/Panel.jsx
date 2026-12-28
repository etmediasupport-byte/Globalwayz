export function Panel({ title, action, className = '', children }) {
  return (
    <section className={`rounded-xl border border-line bg-white p-5 sm:p-6 ${className}`}>
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <h2 className="text-lg font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function EmptyState({ title, children }) {
  return (
    <div className="flex min-h-40 flex-col items-center justify-center px-4 py-6 text-center">
      <p className="font-semibold">{title}</p>
      <p className="mt-1.5 max-w-sm text-muted">{children}</p>
    </div>
  );
}
