/** Temporary page body. Replace it when the page's phase begins. */
export function PlaceholderPage({ title, description, children }) {
  return (
    <section className="py-12 text-center">
      <h1 className="text-3xl font-semibold text-slate-900">{title}</h1>
      <p className="mt-3 text-slate-600">{description}</p>
      {children && <div className="mt-6">{children}</div>}
    </section>
  );
}
