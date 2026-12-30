import { EditorContent, useEditor } from '@tiptap/react';
import { FileUp } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { EditorToolbar } from '../../../../components/editor/EditorToolbar.jsx';
import { EXTENSIONS } from '../../../../components/editor/extensions.js';
import { Button } from '../../../../components/ui/Button.jsx';
import { uploadPageImage } from '../../../../services/cmsService.js';
import { ImportDialog } from './ImportDialog.jsx';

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
 * The Word-style editor for the text of a section. It reads value only once, so give it a new key to
 * show another text. onImport(apply) runs apply after the old text was added to the history.
 */
export function RichTextField({ value, onChange, onImport }) {
  const [isImporting, setIsImporting] = useState(false);
  const editor = useEditor({
    extensions: EXTENSIONS,
    content: value?.document ?? '',
    editorProps: {
      attributes: {
        class: 'rich-content',
        role: 'textbox',
        'aria-label': 'Text of the section',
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
    onUpdate: (update) =>
      onChange(update.editor.isEmpty ? null : { document: update.editor.getJSON() }),
  });

  const importText = ({ html, skippedImages }) => {
    setIsImporting(false);
    if (skippedImages > 0) {
      toast.warning(
        `${skippedImages} ${skippedImages === 1 ? 'picture was' : 'pictures were'} left out. Only JPEG, PNG and WebP up to 5 MB can be used.`,
        { duration: 15_000 },
      );
    }
    onImport(() => editor.commands.setContent(html, { emitUpdate: true }));
  };

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold">Text</p>
        <Button variant="outline" onClick={() => setIsImporting(true)}>
          <FileUp aria-hidden="true" className="size-5" />
          Import Word
        </Button>
      </div>
      <div className="page-editor rounded-xl border border-primary/50 bg-white">
        <div className="sticky top-16 z-10 rounded-t-xl border-b border-line bg-white">
          <EditorToolbar editor={editor} onImages={(files) => addImages(editor, files)} />
        </div>
        <EditorContent editor={editor} className="mx-auto max-w-[51rem] p-5" />
      </div>
      {isImporting && <ImportDialog onImport={importText} onClose={() => setIsImporting(false)} />}
    </div>
  );
}
