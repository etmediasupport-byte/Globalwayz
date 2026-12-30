import { IconChoice } from '../../../../components/forms/IconChoice.jsx';
import { sectionType } from '../../../../constants/sectionTypes.js';
import { CheckField, FieldGroup, SelectField, TextField } from './fields.jsx';
import { ItemsField } from './ItemsField.jsx';
import { BackgroundField, ButtonsField, ImagesField } from './lookFields.jsx';
import { RichTextField } from './RichTextField.jsx';
import { ServicesField } from './ServicesField.jsx';

const SIDES = [
  { id: 'left', name: 'Left of the text' },
  { id: 'right', name: 'Right of the text' },
];
const countNote = (list) => (list.length > 0 ? `(${list.length})` : '');

const HERO_HINT = 'Leave empty to use the one of the service or place.';

/**
 * Everything about one section. onChange(values) changes some of its settings.
 * onImport: see RichTextField
 */
export function SectionForm({ section, suggestions, onChange, onImport }) {
  const type = sectionType(section.type);
  const isHero = section.type === 'hero';
  const isImageText = section.type === 'image-text';
  const field = (name) => ({ value: section[name], onChange: (value) => onChange({ [name]: value }) });

  const pictures = (
    <ImagesField images={section.images} onChange={(images) => onChange({ images })} />
  );

  return (
    <section
      aria-label={`Settings of ${type.name}`}
      className="min-w-0 rounded-xl border border-line bg-white p-5 sm:p-6"
    >
      <h2 className="text-xl font-bold">{type.name}</h2>
      <p className="mt-0.5 text-muted">{type.hint}</p>

      <div className="mt-6 space-y-5 pb-6">
        <TextField
          label="Title"
          {...field('title')}
          maxLength={200}
          placeholder={type.autoTitle}
          hint={isHero ? HERO_HINT : type.autoTitle && 'Leave empty to use the standard title.'}
        />
        <TextField label="Subtitle" {...field('subtitle')} maxLength={300} hint={isHero ? HERO_HINT : null} />
        <TextField
          label="Description"
          {...field('description')}
          rows={3}
          maxLength={5000}
          hint={isHero ? HERO_HINT : null}
        />

        {isHero && (
          <CheckField
            label="Show the cost calculator"
            {...field('showsCalculator')}
            hint="It uses the prices from Pricing Management."
          />
        )}
        {type.records && (
          <CheckField
            label="Show the content managed elsewhere"
            {...field('showsRecords')}
            hint={`This adds ${type.records}. It always follows the service and place of the page.`}
          />
        )}
        {section.type === 'cta' && (
          <div>
            <CheckField
              label="Show “Apply now”"
              {...field('showsApply')}
              hint="Goes to the calculator of this page, or to the application page without one."
            />
            <CheckField
              label="Show “Contact us”"
              {...field('showsContact')}
              hint="Goes to the question form of this page, or to the contact page without one."
            />
          </div>
        )}
        {type.isShared && section.items.length === 0 && (
          <p className="rounded-lg bg-mist p-4">
            Without entries, customers see those of the published standard page. On the standard page
            itself, an empty section is left out.
          </p>
        )}
        {section.type === 'contact' && (
          <CheckField
            label="Show the form for questions"
            {...field('showsForm')}
            hint="Questions arrive in Applications and Enquiries."
          />
        )}
        {type.hasText && (
          <RichTextField value={section.text} onChange={(text) => onChange({ text })} onImport={onImport} />
        )}
        {isImageText && (
          <>
            <fieldset className="space-y-5">
              <legend className="mb-2 font-semibold">Picture</legend>
              {pictures}
            </fieldset>
            <SelectField label="Where is the picture?" options={SIDES} {...field('imageSide')} />
          </>
        )}
        {type.items && (
          <ItemsField type={type.items} items={section.items} onChange={(items) => onChange({ items })} />
        )}
        {section.type === 'related' && (
          <ServicesField ids={section.serviceIds} onChange={(serviceIds) => onChange({ serviceIds })} />
        )}
      </div>

      <FieldGroup title="Buttons" note={countNote(section.buttons)} isUsed={section.buttons.length > 0}>
        <ButtonsField
          buttons={section.buttons}
          suggestions={suggestions}
          onChange={(buttons) => onChange({ buttons })}
        />
      </FieldGroup>
      {!isImageText && (
        <FieldGroup title="Pictures" note={countNote(section.images)} isUsed={section.images.length > 0}>
          {pictures}
        </FieldGroup>
      )}
      <FieldGroup title="Icon" isUsed={Boolean(section.icon)}>
        <IconChoice label="Icon above the title" {...field('icon')} hasNone />
      </FieldGroup>
      <FieldGroup title="Background" isUsed={section.background.style !== 'none'}>
        <BackgroundField
          background={section.background}
          onChange={(background) => onChange({ background })}
        />
      </FieldGroup>
    </section>
  );
}
