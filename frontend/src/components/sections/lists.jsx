import { Check, Plus, Star } from 'lucide-react';
import { imageUrl } from '../../utils/images.js';
import { ServiceIcon } from '../legalization/ServiceIcon.jsx';

// items: [{ id?, title, text, icon?, ... }]. Texts are plain, with line breaks.
const keyOf = ({ id }, index) => id ?? index;

function Text({ children, className = 'mt-1' }) {
  if (!children) return null;
  return (
    <p className={`${className} leading-relaxed break-words whitespace-pre-line text-muted`}>
      {children}
    </p>
  );
}

/** Points with a tick or an icon, or numbered steps. */
export function PointList({ items, isNumbered = false, titleAs: Title = 'h3' }) {
  const List = isNumbered ? 'ol' : 'ul';
  return (
    <List className="space-y-6">
      {items.map((item, index) => (
        <li key={keyOf(item, index)} className="flex gap-4">
          <span
            aria-hidden="true"
            className={`flex size-9 shrink-0 items-center justify-center rounded-full font-display font-bold ${
              isNumbered ? 'bg-primary text-background' : 'on-light bg-teal text-primary'
            }`}
          >
            {isNumbered && index + 1}
            {!isNumbered &&
              (item.icon ? (
                <ServiceIcon name={item.icon} className="size-5" />
              ) : (
                <Check className="size-4" strokeWidth={3} />
              ))}
          </span>
          <div className="min-w-0 flex-1 pt-1">
            {item.title && (
              <Title className="flex flex-wrap items-center gap-x-3 text-lg font-bold break-words">
                {isNumbered && item.icon && (
                  <ServiceIcon name={item.icon} className="size-5 text-secondary" />
                )}
                {item.title}
              </Title>
            )}
            {item.duration && <p className="font-semibold text-secondary">{item.duration}</p>}
            <Text>{item.text}</Text>
            {item.image && (
              <img
                src={imageUrl(item.image)}
                alt=""
                loading="lazy"
                className="mt-3 max-h-80 max-w-full rounded-xl"
              />
            )}
          </div>
        </li>
      ))}
    </List>
  );
}

/** A few short points side by side. */
export function PointGrid({ items, isNumbered = false }) {
  const List = isNumbered ? 'ol' : 'ul';
  return (
    <List className="grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item, index) => (
        <li key={keyOf(item, index)} className="min-w-0 border-t-2 border-primary pt-5">
          {(isNumbered || item.icon) && (
            <p aria-hidden="true" className="mb-3 flex items-center gap-3 text-secondary">
              {isNumbered && <span className="font-display text-2xl font-extrabold">{index + 1}</span>}
              {item.icon && <ServiceIcon name={item.icon} className="size-7" />}
            </p>
          )}
          {item.title && <h3 className="text-xl font-bold break-words">{item.title}</h3>}
          <Text className="mt-2">{item.text}</Text>
        </li>
      ))}
    </List>
  );
}

/** items may have isRequired. Only optional ones are marked. */
export function Checklist({ items }) {
  return (
    <ul className="border-t border-line">
      {items.map((item, index) => (
        <li key={keyOf(item, index)} className="flex gap-3.5 border-b border-line py-3.5">
          {item.icon && <ServiceIcon name={item.icon} className="mt-0.5 size-5 text-secondary" />}
          <div className="min-w-0">
            <p className="font-semibold break-words">
              {item.title}
              {item.isRequired === false && (
                <span className="font-normal text-muted"> (optional)</span>
              )}
            </p>
            <Text className="mt-0.5">{item.text}</Text>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Rows with a value such as a price or a number of days. valueName: the key of that value. */
export function ValueList({ items, valueName }) {
  return (
    <ul className="border-t border-line">
      {items.map((item, index) => (
        <li
          key={keyOf(item, index)}
          className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 border-b border-line py-4"
        >
          <div className="min-w-0 flex-[1_1_14rem]">
            <p className="text-lg font-semibold break-words">{item.title}</p>
            <Text className="mt-0.5">{item.text}</Text>
          </div>
          {item[valueName] && (
            <p className="font-display text-xl font-extrabold">{item[valueName]}</p>
          )}
        </li>
      ))}
    </ul>
  );
}

export function FaqList({ items }) {
  return (
    <div className="border-t border-line">
      {items.map((item, index) => (
        <details key={keyOf(item, index)} className="group border-b border-line">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-4 font-display text-lg font-bold [&::-webkit-details-marker]:hidden">
            {item.title}
            <Plus
              aria-hidden="true"
              className="shrink-0 transition-transform group-open:rotate-45"
            />
          </summary>
          <Text className="pb-5">{item.text}</Text>
        </details>
      ))}
    </div>
  );
}

export function ReviewList({ items, className = 'space-y-8' }) {
  return (
    <ul className={className}>
      {items.map(({ rating, title, text, id }, index) => (
        <li key={id ?? index} className="min-w-0">
          <p role="img" aria-label={`${rating} out of 5`} className="flex gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                aria-hidden="true"
                className={`size-5 text-secondary ${star <= rating ? 'fill-current' : ''}`}
              />
            ))}
          </p>
          {text && (
            <blockquote className="mt-2 text-lg leading-relaxed break-words whitespace-pre-line">
              {text}
            </blockquote>
          )}
          {title && <p className="mt-2 font-semibold">{title}</p>}
        </li>
      ))}
    </ul>
  );
}
