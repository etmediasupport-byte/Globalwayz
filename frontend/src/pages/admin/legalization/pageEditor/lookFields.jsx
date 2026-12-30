import { Plus, Trash2 } from 'lucide-react';
import { useId } from 'react';
import { ImageUpload } from '../../../../components/forms/ImageUpload.jsx';
import { Button } from '../../../../components/ui/Button.jsx';
import { IconButton } from '../../../../components/ui/IconButton.jsx';
import { completeHref, isButtonHref } from '../../../../utils/pageHtml.js';
import { CheckField, SelectField, TextField } from './fields.jsx';
import { change, move, newButton } from './sectionList.js';
import { SortableList } from './SortableList.jsx';

export function ImagesField({ images, onChange }) {
  const set = (index, values) =>
    onChange(images.map((image, at) => (at === index ? { ...image, ...values } : image)));
  return (
    <>
      {images.map((image, index) => (
        <div key={index} className="space-y-3 rounded-lg border border-line p-4">
          <ImageUpload
            label={`Picture ${index + 1}`}
            isLabelHidden
            value={image.src}
            onChange={(src) =>
              src ? set(index, { src }) : onChange(images.filter((_, at) => at !== index))
            }
          />
          <TextField
            label="Description for people who cannot see it"
            value={image.alt}
            maxLength={300}
            onChange={(alt) => set(index, { alt })}
          />
        </div>
      ))}
      <ImageUpload
        // A new one after every upload, so it is always empty.
        key={images.length}
        label="Add a picture"
        isLabelHidden
        value=""
        onChange={(src) => onChange([...images, { src, alt: '' }])}
        hint="JPEG, PNG or WebP, up to 5 MB"
      />
    </>
  );
}

const STYLES = [
  { id: 'primary', name: 'Filled' },
  { id: 'outline', name: 'Outline' },
];

/** suggestions: [{ href, name }] addresses to choose from. */
export function ButtonsField({ buttons, suggestions, onChange }) {
  const listId = useId();
  return (
    <>
      <datalist id={listId}>
        {suggestions.map(({ href, name }) => (
          <option key={href} value={href}>
            {name}
          </option>
        ))}
      </datalist>
      <SortableList
        label="Buttons"
        items={buttons}
        nameOf={({ label }, index) => label.trim() || `button ${index + 1}`}
        onMove={(from, to) => onChange(move(buttons, from, to))}
        className="space-y-3"
        rowClassName={() => 'rounded-lg border border-line bg-white'}
      >
        {({ id, label, href, style, isNewTab }, index, handle) => {
          const set = (values) => onChange(change(buttons, id, values));
          const isWrong = Boolean(href.trim()) && !isButtonHref(href);
          return (
            <div className="flex gap-1 p-2 pr-3">
              {handle}
              <div className="grid min-w-0 flex-1 gap-3 pt-1.5 pb-2 sm:grid-cols-2">
                <TextField
                  label="Button text"
                  value={label}
                  maxLength={80}
                  placeholder="Apply now"
                  onChange={(value) => set({ label: value })}
                />
                <TextField
                  label="Link"
                  value={href}
                  list={listId}
                  maxLength={2000}
                  placeholder="#contact or https://…"
                  onChange={(value) => set({ href: value })}
                  onBlur={() => set({ href: completeHref(href) })}
                  error={isWrong && 'Enter a web address, a page such as /register, or a section such as #contact'}
                />
                <SelectField
                  label="Look"
                  value={style}
                  options={STYLES}
                  onChange={(value) => set({ style: value })}
                />
                <div className="self-end">
                  <CheckField
                    label="Open in a new tab"
                    value={isNewTab}
                    onChange={(value) => set({ isNewTab: value })}
                  />
                </div>
              </div>
              <IconButton
                label={`Delete ${label.trim() || `button ${index + 1}`}`}
                icon={Trash2}
                onClick={() => onChange(buttons.filter((button) => button.id !== id))}
              />
            </div>
          );
        }}
      </SortableList>
      <Button variant="outline" onClick={() => onChange([...buttons, newButton()])}>
        <Plus aria-hidden="true" className="size-5" />
        Add a button
      </Button>
    </>
  );
}

const BACKGROUNDS = [
  { id: 'none', name: 'White' },
  { id: 'light', name: 'Light blue' },
  { id: 'dark', name: 'Navy' },
  { id: 'brand', name: 'Blue gradient' },
  { id: 'color', name: 'Another colour' },
  { id: 'image', name: 'Picture' },
];

export function BackgroundField({ background, onChange }) {
  const id = useId();
  const { style, color, image } = background;
  const set = (values) => onChange({ ...background, ...values });
  return (
    <>
      <SelectField
        label="Background"
        value={style}
        options={BACKGROUNDS}
        onChange={(value) =>
          // The colour box always shows a colour, so that is the one to use.
          set({ style: value, ...(value === 'color' && !color && { color: '#eaf4fb' }) })
        }
      />
      {style === 'color' && (
        <div>
          <label htmlFor={id} className="mb-1.5 block font-semibold">
            Colour
          </label>
          <input
            id={id}
            type="color"
            value={color || '#eaf4fb'}
            onChange={(event) => set({ color: event.target.value })}
            className="h-11 w-20 cursor-pointer rounded-lg border border-primary/50 bg-white p-1"
          />
          <p className="mt-1.5 text-sm text-muted">The text turns navy or white, whichever reads best.</p>
        </div>
      )}
      {style === 'image' && (
        <ImageUpload
          label="Background picture"
          value={image}
          onChange={(value) => set({ image: value })}
          hint="It is darkened, so white text stays readable on it."
        />
      )}
    </>
  );
}
