import { Trash2 } from 'lucide-react';
import { CONTROL } from '../forms/controlStyles.js';

/** Shown while an image is selected. */
export function ImageBar({ editor, attrs }) {
  const change = (values) => editor.commands.updateAttributes('image', values);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line px-3 py-2">
      <label className="flex min-w-60 flex-1 items-center gap-2 font-medium">
        <span className="shrink-0">Alt text</span>
        <input
          value={attrs.alt ?? ''}
          maxLength={300}
          placeholder="Describe the image for people who cannot see it"
          onChange={(event) => change({ alt: event.target.value })}
          className={CONTROL}
        />
      </label>
      <label className="flex items-center gap-2 font-medium">
        Width
        <select
          value={attrs.width ? 'own' : ''}
          onChange={(event) => change({ width: Number(event.target.value) || null })}
          className={`${CONTROL} w-auto`}
        >
          <option value="">Original</option>
          {attrs.width && <option value="own">{attrs.width} pixels</option>}
          <option value="200">Small</option>
          <option value="400">Medium</option>
          <option value="720">Large</option>
        </select>
      </label>
      <button
        type="button"
        onClick={() => editor.chain().focus().deleteSelection().run()}
        className="flex min-h-10 items-center gap-2 rounded-lg px-2 font-medium text-red-700 hover:bg-mist"
      >
        <Trash2 aria-hidden="true" className="size-5" />
        Remove image
      </button>
    </div>
  );
}
