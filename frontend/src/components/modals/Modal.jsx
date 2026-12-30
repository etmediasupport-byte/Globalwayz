import { X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';

/** Render it only while open. The browser traps focus and closes it on Escape. */
export function Modal({ title, onClose, isWide = false, children }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        // A file input inside also reports that choosing a file was cancelled.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onClose();
      }}
      className={`m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-xl bg-white p-5 text-primary backdrop:bg-primary/60 sm:p-7 ${isWide ? 'max-w-6xl' : 'max-w-xl'}`}
    >
      <div className="mb-5 flex items-center justify-between gap-4">
        <h2 id={titleId} className="text-2xl font-bold">
          {title}
        </h2>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-mist"
        >
          <X aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
