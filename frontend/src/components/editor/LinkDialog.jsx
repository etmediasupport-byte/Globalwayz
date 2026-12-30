import { useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { completeHref, isSafeHref } from '../../utils/pageHtml.js';
import { CONTROL } from '../forms/controlStyles.js';
import { Modal } from '../modals/Modal.jsx';
import { Button } from '../ui/Button.jsx';

/** Adds, changes or removes the link at the selection. */
export function LinkDialog({ editor, onClose }) {
  const id = useId();
  const current = editor.getAttributes('link');
  const isText = !editor.state.selection.empty || Boolean(current.href);
  const [href, setHref] = useState(current.href ?? '');
  const [text, setText] = useState('');
  const [isNewTab, setIsNewTab] = useState(current.target === '_blank');
  const [problem, setProblem] = useState('');

  const save = (event) => {
    event.preventDefault();
    // The editor can be part of another form.
    event.stopPropagation();
    const address = completeHref(href);
    if (!isSafeHref(address)) {
      setProblem('Enter a web address, an email address, or a page of this website such as /legalization');
      return;
    }
    const attrs = { href: address, target: isNewTab ? '_blank' : null };
    const chain = editor.chain().focus();
    if (isText) {
      chain.extendMarkRange('link').setLink(attrs).run();
    } else {
      chain
        .insertContent({ type: 'text', text: text.trim() || address, marks: [{ type: 'link', attrs }] })
        .run();
    }
    onClose();
  };

  // Outside of the page, because a form cannot be inside another one.
  return createPortal(
    <Modal title={current.href ? 'Change link' : 'Add link'} onClose={onClose}>
      <form onSubmit={save} noValidate className="space-y-5">
        {!isText && (
          <div>
            <label htmlFor={`${id}-text`} className="mb-1.5 block font-semibold">
              Text
            </label>
            <input
              id={`${id}-text`}
              value={text}
              onChange={(event) => setText(event.target.value)}
              className={CONTROL}
            />
          </div>
        )}
        <div>
          <label htmlFor={`${id}-href`} className="mb-1.5 block font-semibold">
            Address
          </label>
          <input
            id={`${id}-href`}
            value={href}
            placeholder="https://example.com"
            aria-invalid={Boolean(problem)}
            onChange={(event) => setHref(event.target.value)}
            className={CONTROL}
          />
          {problem && (
            <p role="alert" className="mt-1.5 text-sm font-medium text-red-700">
              {problem}
            </p>
          )}
        </div>
        <label className="flex min-h-11 items-center gap-3 font-semibold">
          <input
            type="checkbox"
            checked={isNewTab}
            onChange={(event) => setIsNewTab(event.target.checked)}
            className="size-5 accent-primary"
          />
          Open in a new tab
        </label>
        <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-5">
          {current.href && (
            <Button
              variant="outline"
              className="mr-auto"
              onClick={() => {
                editor.chain().focus().extendMarkRange('link').unsetLink().run();
                onClose();
              }}
            >
              Remove link
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save link</Button>
        </div>
      </form>
    </Modal>,
    document.body,
  );
}
