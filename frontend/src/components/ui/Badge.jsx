const TONES = {
  good: 'bg-teal/25',
  busy: 'bg-sky-blue/20',
  waiting: 'bg-amber-100',
  quiet: 'border border-line text-muted',
};

export function Badge({ tone, children }) {
  return (
    <span
      className={`inline-block rounded-full px-3 py-0.5 text-sm font-medium whitespace-nowrap ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
