import { useController } from 'react-hook-form';
import { RichTextEditor } from '../editor/RichTextEditor.jsx';

/** Formatted text. The value is the document of the editor. */
export default function RichTextPicker({ field, control }) {
  const { field: input } = useController({ name: field.name, control });
  return (
    <>
      <RichTextEditor
        label={field.label}
        content={input.value}
        onChange={(document) => input.onChange(document ?? '')}
        toolbarClass="-top-5 sm:-top-7"
      />
      {field.hint && <p className="mt-1.5 text-sm text-muted">{field.hint}</p>}
    </>
  );
}
