/** One of several choices of which exactly one is on, such as a tab. */
export function ToggleButton({ isOn, className = '', ...props }) {
  return (
    <button
      type="button"
      aria-pressed={isOn}
      className={`min-h-11 rounded-lg border border-line bg-white px-4 font-medium transition-colors hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-white ${className}`}
      {...props}
    />
  );
}
