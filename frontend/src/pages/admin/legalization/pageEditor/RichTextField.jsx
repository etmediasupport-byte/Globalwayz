import { FileUp } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { RichTextEditor } from '../../../../components/editor/RichTextEditor.jsx';
import { Button } from '../../../../components/ui/Button.jsx';
import { ImportDialog } from './ImportDialog.jsx';

function WordImport({ editor, onImport }) {
  const [isOpen, setIsOpen] = useState(false);

  const importText = ({ html, skippedImages }) => {
    setIsOpen(false);
    if (skippedImages > 0) {
      toast.warning(
        `${skippedImages} ${skippedImages === 1 ? 'picture was' : 'pictures were'} left out. Only JPEG, PNG and WebP up to 5 MB can be used.`,
        { duration: 15_000 },
      );
    }
    onImport(() => editor.commands.setContent(html, { emitUpdate: true }));
  };

  return (
    <>
      <Button variant="outline" onClick={() => setIsOpen(true)}>
        <FileUp aria-hidden="true" className="size-5" />
        Import Word
      </Button>
      {isOpen && <ImportDialog onImport={importText} onClose={() => setIsOpen(false)} />}
    </>
  );
}

/**
 * The text of a section. It reads value only once, so give it a new key to show another text.
 * onImport(apply) runs apply after the old text was added to the history.
 */
export const RichTextField = ({ value, onChange, onImport }) => (
  <RichTextEditor
    label="Text"
    name="Text of the section"
    content={value?.document}
    onChange={(document) => onChange(document && { document })}
    renderAction={(editor) => <WordImport editor={editor} onImport={onImport} />}
  />
);
