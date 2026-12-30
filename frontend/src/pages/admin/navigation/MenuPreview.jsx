import { useState } from 'react';
import { ToggleButton } from '../../../components/ui/ToggleButton.jsx';
import { DesktopMenu } from '../../../layouts/siteMenu/DesktopMenu.jsx';
import { MobileMenu } from '../../../layouts/siteMenu/MobileMenu.jsx';

/** The menu as visitors would get it. Its links do nothing here. */
export function MenuPreview({ preview: { data, error } }) {
  const [isPhone, setIsPhone] = useState(false);
  const items = data?.items ?? [];
  const main = items.filter(({ placement }) => placement === 'MAIN');
  const topBar = items.filter(({ placement }) => placement === 'TOP_BAR');
  return (
    <section className="rounded-xl border border-line bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-bold">Preview</h2>
        <ToggleButton isOn={!isPhone} onClick={() => setIsPhone(false)}>
          Computer
        </ToggleButton>
        <ToggleButton isOn={isPhone} onClick={() => setIsPhone(true)}>
          Phone
        </ToggleButton>
      </div>
      {error && (
        <p role="status" className="mb-3 rounded-lg bg-amber-100 px-4 py-2.5 font-medium">
          {error.code === 'VALIDATION_ERROR'
            ? 'An item is not complete, so the preview shows the menu before that.'
            : `The preview could not be updated: ${error.message}`}
        </p>
      )}
      <div
        onClickCapture={(event) => {
          if (event.target.closest('a')) event.preventDefault();
        }}
      >
        {isPhone ? (
          <div className="mx-auto h-[32rem] max-w-sm overflow-y-auto rounded-xl border border-line px-5">
            <MobileMenu items={[...main, ...topBar]} />
          </div>
        ) : (
          <div className="relative rounded-lg border border-line">
            <p className="flex min-h-9 flex-wrap items-center gap-x-6 rounded-t-lg bg-primary px-4 text-sm font-medium text-white">
              {topBar.map(({ id, label }) => (
                <span key={id}>{label}</span>
              ))}
            </p>
            <div className="p-2">
              <DesktopMenu items={main} />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
