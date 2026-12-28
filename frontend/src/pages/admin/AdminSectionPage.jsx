/** Holding page for an admin section whose module has not been built yet. */
export function AdminSectionPage({ section }) {
  const { label, icon: Icon, empty, purpose } = section;
  return (
    <>
      <h1 className="text-3xl font-extrabold tracking-tight text-primary">{label}</h1>
      <div className="mt-6 flex flex-col items-center rounded-xl border border-line bg-white px-6 py-20 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-mist text-primary">
          <Icon aria-hidden="true" className="size-7" strokeWidth={1.6} />
        </span>
        <h2 className="mt-5 text-xl font-bold">{empty}</h2>
        <p className="mt-2 max-w-md leading-relaxed text-muted">{purpose}</p>
      </div>
    </>
  );
}
