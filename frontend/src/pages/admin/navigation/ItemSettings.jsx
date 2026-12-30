import { Field } from '../../../components/forms/Field.jsx';
import { IconChoice } from '../../../components/forms/IconChoice.jsx';
import { ITEM_TYPES, placeOf, placesFor, typeOf } from './menuTree.js';
import { statusOf } from './useMenuRecords.js';

const LIST_HINT = 'New ones appear by themselves. Choose what is left out under “Services and places in the menus”.';

/** The settings of one menu item. onChange receives only what changed. */
export function ItemSettings({ items, item, records, nameOf, problems = {}, onChange, onMove }) {
  const type = typeOf(item);
  const place = placeOf(items, item);
  const isTop = place === 'MAIN' || place === 'TOP_BAR';
  const isGroup = !type.canStandAlone;
  const hasUrl = !type.record;
  const options = type.record
    ? records[type.record].map((record) => {
        const status = statusOf(record);
        return { id: record.id, name: status ? `${record.name} (${status})` : record.name };
      })
    : [];
  const field = (name) => ({
    value: item[name] ?? '',
    onChange: (value) => onChange({ [name]: value }),
    error: problems[name],
  });

  return (
    <div className="space-y-4">
      <Field
        kind="select"
        label="What it shows"
        options={
          place === 'TOP_BAR' ? ITEM_TYPES.filter(({ canStandAlone }) => canStandAlone) : ITEM_TYPES
        }
        emptyLabel=""
        hint={type.isList ? LIST_HINT : undefined}
        {...field('type')}
        onChange={(value) => onChange({ type: value, recordId: null })}
      />
      {type.record && (
        <Field
          kind="select"
          label={type.name}
          options={options}
          hint="The link always follows the address of its page. Drafts and inactive ones stay hidden from visitors."
          {...field('recordId')}
          onChange={(value) => onChange({ recordId: value || null })}
        />
      )}
      <Field
        label="Menu label"
        maxLength={60}
        optional={Boolean(type.record)}
        hint={type.record ? 'Without it, the name is used.' : undefined}
        {...field('label')}
      />
      {hasUrl && (
        <Field
          label={isGroup ? 'Link to a page about all of them' : 'Link'}
          optional={isGroup}
          hint="A page of this website such as /contact, or a full address that starts with https://. For a service, country or state, choose it above instead, so the link never breaks."
          {...field('url')}
        />
      )}
      {isGroup && !isTop && (
        <Field
          kind="textarea"
          label="Description"
          rows={2}
          maxLength={160}
          optional
          {...field('description')}
        />
      )}
      <Field
        kind="select"
        label="Place"
        options={placesFor(items, item, nameOf)}
        emptyLabel=""
        value={place}
        onChange={onMove}
        error={problems.placement}
      />
      <div>
        <Field kind="checkbox" label="Visible" {...field('isVisible')} />
        {(item.url || type.canStandAlone) && (
          <Field kind="checkbox" label="Open in a new tab" {...field('isNewTab')} />
        )}
        {isTop && (
          <Field
            kind="checkbox"
            label="Also at the bottom of every page"
            hint={isGroup ? 'Only with a link to a page about all of them.' : undefined}
            {...field('isInFooter')}
          />
        )}
        {place === 'MAIN' && isGroup && (
          <Field
            kind="checkbox"
            label="Show featured services beside it"
            hint="Up to four services marked as featured."
            {...field('showsFeatured')}
          />
        )}
      </div>
      <IconChoice
        label="Icon"
        hasNone
        value={item.icon ?? ''}
        onChange={(icon) => onChange({ icon: icon || null })}
      />
    </div>
  );
}
