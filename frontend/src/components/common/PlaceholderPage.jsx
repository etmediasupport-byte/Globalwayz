/** Temporary page body. Replace it when the page's phase begins. */
export function PlaceholderPage({ title, description, children }) {
  return (
    <section className="mx-auto max-w-2xl px-5 py-16 text-center">
      <h1 className="text-3xl font-semibold text-primary">{title}</h1>
      <p className="mt-3 text-muted">{description}</p>
      {children && <div className="mt-6">{children}</div>}
    </section>
  );
}
