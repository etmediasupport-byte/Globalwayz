import { ArrowRight, ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import { ServiceIcon } from '../../components/legalization/ServiceIcon.jsx';
import { imageUrl } from '../../utils/images.js';
import { hasPanel, isWidePanel } from './menuItems.js';
import { MenuLabel, MenuLink } from './MenuLink.jsx';

const ROW =
  'flex min-h-10 flex-1 items-center gap-2.5 rounded-lg px-3 py-2 leading-snug font-medium transition-colors hover:bg-mist hover:text-secondary aria-[current=page]:bg-mist aria-[current=page]:text-secondary';

// A longer group gets twice the width, where there is room.
const LONG = 9;

/** One entry. Services nested under it are shown on request. */
function Entry({ item }) {
  const [isOpen, setIsOpen] = useState(false);
  const listId = useId();
  if (item.isGroup) {
    return (
      <li className="mt-3 break-inside-avoid">
        <Group item={item} isNested />
      </li>
    );
  }
  return (
    <li className="break-inside-avoid">
      <div className="flex items-center">
        <MenuLink item={item} className={ROW}>
          <MenuLabel item={item} />
        </MenuLink>
        {hasPanel(item) && (
          <button
            type="button"
            aria-expanded={isOpen}
            aria-controls={listId}
            aria-label={`More under ${item.label}`}
            onClick={() => setIsOpen((open) => !open)}
            className="flex size-10 shrink-0 items-center justify-center rounded-lg hover:bg-mist"
          >
            <ChevronDown
              aria-hidden="true"
              className={`size-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
            />
          </button>
        )}
      </div>
      {hasPanel(item) && (
        <ul id={listId} hidden={!isOpen} className="ml-5 border-l border-line pl-2">
          {item.children.map((child) => (
            <Entry key={child.id} item={child} />
          ))}
        </ul>
      )}
    </li>
  );
}

const Entries = ({ items, className = '' }) => (
  <ul className={className}>
    {items.map((item) => (
      <Entry key={item.id} item={item} />
    ))}
  </ul>
);

/** A heading with its entries. columns: classes that spread them over the width. */
function Group({ item, isNested, columns = '' }) {
  const heading = isNested
    ? 'px-3 text-sm font-semibold text-muted'
    : 'flex items-center gap-2.5 px-3 font-display text-lg font-bold';
  return (
    <>
      <div className={isNested ? 'mb-1' : 'mb-2 border-b border-line pb-3'}>
        {item.to ? (
          <MenuLink item={item} className={`${heading} hover:underline`}>
            <MenuLabel item={item} />
          </MenuLink>
        ) : (
          <p className={heading}>
            <MenuLabel item={item} />
          </p>
        )}
        {!isNested && item.description && (
          <p className="mt-1 line-clamp-2 px-3 text-sm text-muted">{item.description}</p>
        )}
      </div>
      <Entries items={item.children} className={columns} />
    </>
  );
}

function Featured({ services }) {
  return (
    <div className="rounded-xl bg-mist p-4 lg:w-80 lg:shrink-0">
      <p className="mb-2 px-2 font-display text-lg font-bold">Featured</p>
      <ul className="space-y-1">
        {services.map((service) => (
          <li key={service.id}>
            <MenuLink
              item={service}
              className="flex items-start gap-3 rounded-lg p-2 transition-colors hover:bg-white"
            >
              {service.image ? (
                <img
                  src={imageUrl(service.image)}
                  alt=""
                  loading="lazy"
                  className="size-12 shrink-0 rounded-lg object-cover"
                />
              ) : (
                <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-white text-secondary">
                  <ServiceIcon name={service.icon} />
                </span>
              )}
              <span className="min-w-0">
                <span className="block leading-snug font-semibold">{service.label}</span>
                <span className="mt-0.5 line-clamp-2 text-sm text-muted">{service.summary}</span>
              </span>
            </MenuLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What opens under a header entry: a column for every group, or a list. */
export function MenuPanel({ item }) {
  const groups = item.children.filter(({ isGroup }) => isGroup);
  const entries = item.children.filter(({ isGroup }) => !isGroup);
  return (
    <>
      <div className="flex flex-col gap-6 lg:flex-row">
        <div className="@container min-w-0 flex-1 space-y-5">
          {groups.length > 0 && (
            <div className="grid grid-cols-[repeat(auto-fit,minmax(14rem,1fr))] gap-6">
              {groups.map((group) => {
                const isLong = groups.length > 1 && group.children.length > LONG;
                return (
                  <div key={group.id} className={`min-w-0 ${isLong ? '@lg:col-span-2' : ''}`}>
                    <Group
                      item={group}
                      columns={isLong || groups.length === 1 ? 'columns-[13rem] gap-6' : ''}
                    />
                  </div>
                );
              })}
            </div>
          )}
          {entries.length > 0 && (
            <Entries
              items={entries}
              className={isWidePanel(item) ? 'columns-[13rem] gap-6' : ''}
            />
          )}
        </div>
        {item.featured.length > 0 && <Featured services={item.featured} />}
      </div>
      {item.to && (
        <MenuLink
          item={item}
          className="mt-4 flex min-h-11 items-center gap-2 border-t border-line px-3 pt-3 font-semibold text-secondary hover:underline"
        >
          {item.isGroup ? `All ${item.label}` : item.label}
          <ArrowRight aria-hidden="true" className="size-4" />
        </MenuLink>
      )}
    </>
  );
}
