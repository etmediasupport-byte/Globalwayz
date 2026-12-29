export function IconButton({ label, icon: Icon, className = '', ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`flex size-10 shrink-0 items-center justify-center rounded-lg hover:bg-mist disabled:opacity-50 ${className}`}
      {...props}
    >
      <Icon aria-hidden="true" className="size-5" />
    </button>
  );
}
