import { EditorContent, useEditor } from '@tiptap/react';
import { toast } from 'sonner';
import { uploadPageImage } from '../../services/cmsService.js';
import { EditorToolbar } from './EditorToolbar.jsx';
import { EXTENSIONS } from './extensions.js';

const imagesIn = (files) => [...(files ?? [])].filter(({ type }) => type.startsWith('image/'));

async function addImages(editor, files, position) {
  for (const file of files) {
    try {
      const src = await uploadPageImage(file);
      const node = { type: 'image', attrs: { src } };
      if (position === undefined) editor.chain().focus().insertContent(node).run();
      else editor.chain().focus().insertContentAt(position, node).run();
    } catch (uploadError) {
      toast.error(`${file.name}: ${uploadError.message}`);
    }
  }
}

/**
 * Pressing Enter in a setting of the toolbar must not send the form around the editor. The dialog for
 * links is elsewhere on the page and has a form of its own.
 */
const keepForm = (event) => {
  const { key, target, currentTarget } = event;
  if (key === 'Enter' && target.tagName === 'INPUT' && currentTarget.contains(target)) {
    event.preventDefault();
  }
};

/**
 * The Word-style editor. It reads content, a document, only once, so give it a new key to show
 * another text. onChange gets the document, or null when it is empty.
 * renderAction(editor): something beside the label
 * toolbarClass:         how far from the top the toolbar stays while scrolling
 */
export function RichTextEditor({
  label,
  name = label,
  content,
  onChange,
  renderAction,
  toolbarClass = 'top-16',
}) {
  const editor = useEditor({
    extensions: EXTENSIONS,
    content: content || '',
    editorProps: {
      attributes: {
        class: 'rich-content',
        role: 'textbox',
        'aria-label': name,
        'aria-multiline': 'true',
      },
      handlePaste: (view, event) => {
        const files = imagesIn(event.clipboardData?.files);
        // Word also adds a picture of the copied text. The text itself is wanted then.
        if (files.length === 0 || event.clipboardData.getData('text/plain').trim()) return false;
        addImages(view.dom.editor, files);
        return true;
      },
      handleDrop: (view, event, slice, isMoved) => {
        const files = isMoved ? [] : imagesIn(event.dataTransfer?.files);
        if (files.length === 0) return false;
        event.preventDefault();
        const position = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
        addImages(view.dom.editor, files, position);
        return true;
      },
    },
    onUpdate: (update) => onChange(update.editor.isEmpty ? null : update.editor.getJSON()),
  });

  return (
    <div onKeyDown={keepForm}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold">{label}</p>
        {renderAction?.(editor)}
      </div>
      <div className="page-editor rounded-xl border border-primary/50 bg-white">
        <div className={`sticky z-10 rounded-t-xl border-b border-line bg-white ${toolbarClass}`}>
          <EditorToolbar editor={editor} onImages={(files) => addImages(editor, files)} />
        </div>
        <EditorContent editor={editor} className="mx-auto max-w-[51rem] p-5" />
      </div>
    </div>
  );
}
