import { BadgeCheck, Check, Clock, FileText, Plus, Star } from 'lucide-react';
import { formatDate } from '../../utils/dates.js';
import { imageUrl } from '../../utils/images.js';
import { RichContent } from '../common/RichContent.jsx';
import { ServiceIcon } from '../legalization/ServiceIcon.jsx';
import { CARD } from './cardStyles.js';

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

const Tile = ({ className = '', ...props }) => (
  <span
    aria-hidden="true"
    className={`flex size-11 shrink-0 items-center justify-center rounded-xl bg-mist text-secondary ${className}`}
    {...props}
  />
);

/** Points with a tick or an icon, or numbered steps joined by a line. A step can have its own number. */
export function PointList({ items, isNumbered = false, titleAs: Title = 'h3' }) {
  const List = isNumbered ? 'ol' : 'ul';
  return (
    <List className={isNumbered ? '' : 'space-y-6'}>
      {items.map((item, index) => (
        <li
          key={keyOf(item, index)}
          className={`flex gap-4 sm:gap-5 ${isNumbered ? 'relative pb-9 last:pb-0' : ''}`}
        >
          {isNumbered && index < items.length - 1 && (
            <span aria-hidden="true" className="absolute top-10 bottom-0 left-[1.1875rem] w-0.5 bg-line" />
          )}
          <span
            aria-hidden="true"
            className={`flex shrink-0 items-center justify-center rounded-full font-display font-bold ${
              isNumbered ? 'size-10 bg-primary text-background' : 'on-light size-9 bg-teal text-primary'
            }`}
          >
            {isNumbered && (item.number ?? index + 1)}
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
            {item.duration && (
              <p className="mt-1 flex items-center gap-1.5 font-semibold text-secondary">
                <Clock aria-hidden="true" className="size-4 shrink-0" />
                {item.duration}
              </p>
            )}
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

/** Four fit next to each other, any other number in rows of three. */
const columnsFor = ({ length }) => (length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3');

/** A few short points side by side. */
export function PointGrid({ items, isNumbered = false }) {
  const List = isNumbered ? 'ol' : 'ul';
  return (
    <List className={`grid gap-5 sm:grid-cols-2 ${columnsFor(items)}`}>
      {items.map((item, index) => (
        <li key={keyOf(item, index)} className={`${CARD} p-6`}>
          {(isNumbered || item.icon) && (
            <div aria-hidden="true" className="mb-5 flex items-center justify-between gap-3">
              {item.icon ? (
                <Tile>
                  <ServiceIcon name={item.icon} />
                </Tile>
              ) : (
                <Tile className="font-display text-lg font-extrabold">{index + 1}</Tile>
              )}
              {isNumbered && item.icon && (
                <span className="font-display text-3xl font-extrabold text-muted">{index + 1}</span>
              )}
            </div>
          )}
          {item.title && <h3 className="text-lg font-bold break-words">{item.title}</h3>}
          <Text className="mt-2">{item.text}</Text>
        </li>
      ))}
    </List>
  );
}

/** items may have isRequired, formats and a sample. Only optional ones are marked. */
export function Checklist({ items }) {
  return (
    <ul className="space-y-3">
      {items.map((item, index) => (
        <li key={keyOf(item, index)} className={`${CARD} flex gap-4 p-4 sm:p-5`}>
          <Tile>
            {item.icon ? (
              <ServiceIcon name={item.icon} className="size-5" />
            ) : (
              <FileText className="size-5" strokeWidth={1.8} />
            )}
          </Tile>
          <div className="min-w-0 self-center">
            <p className="font-semibold break-words">
              {item.title}
              {item.isRequired === false && (
                <span className="font-normal text-muted"> (optional)</span>
              )}
            </p>
            <Text className="mt-0.5">{item.text}</Text>
            {item.formats?.length > 0 && (
              <p className="mt-1 text-sm text-muted">Accepted: {item.formats.join(', ')}</p>
            )}
            {item.sample && (
              <a
                href={imageUrl(item.sample)}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex min-h-9 items-center font-semibold text-secondary underline underline-offset-4"
              >
                See a sample
                <span className="sr-only"> of {item.title}, opens in a new tab</span>
              </a>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Rows with a value such as a price or a number of days. valueName: the key of that value. */
export function ValueList({ items, valueName }) {
  return (
    <ul className="space-y-3">
      {items.map((item, index) => (
        <li
          key={keyOf(item, index)}
          className={`${CARD} flex flex-wrap items-center justify-between gap-x-8 gap-y-2 p-5 sm:px-6`}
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

/** html: formatted by the text editor. It is shown instead of text. */
export function FaqList({ items, isOpen = false }) {
  return (
    <div className="space-y-3">
      {items.map((item, index) => (
        <details key={keyOf(item, index)} open={isOpen} className={`${CARD} group`}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 rounded-xl px-5 py-4 font-display text-lg font-bold sm:px-6 [&::-webkit-details-marker]:hidden">
            {item.title}
            <Plus
              aria-hidden="true"
              className="shrink-0 text-secondary transition-transform group-open:rotate-45"
            />
          </summary>
          {item.html ? (
            <RichContent html={item.html} className="px-5 pb-5 sm:px-6" />
          ) : (
            <Text className="px-5 pb-5 sm:px-6">{item.text}</Text>
          )}
        </details>
      ))}
    </div>
  );
}

/** What is known about where a review comes from. Only customers of ours are called verified. */
function ReviewSource({ isVerified, sourceName, sourceUrl }) {
  if (isVerified) {
    return (
      <span className="inline-flex items-center gap-1.5 font-semibold text-secondary">
        <BadgeCheck aria-hidden="true" className="size-4 shrink-0" />
        Verified customer
      </span>
    );
  }
  if (!sourceName) return null;
  return sourceUrl ? (
    <a href={sourceUrl} target="_blank" rel="noreferrer nofollow" className="underline">
      From {sourceName}
    </a>
  ) : (
    `From ${sourceName}`
  );
}

/** items: [{ title, rating, text, image?, reviewDate, about?, isVerified, sourceName, sourceUrl }] */
export function ReviewList({ items, className = 'space-y-5' }) {
  return (
    <ul className={className}>
      {items.map(({ id, title, rating, text, image, reviewDate, about, ...source }) => (
        <li key={id} className={`${CARD} flex flex-col p-6`}>
          <p role="img" aria-label={`${rating} out of 5`} className="flex gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                aria-hidden="true"
                className={`size-5 text-secondary ${star <= rating ? 'fill-current' : ''}`}
              />
            ))}
          </p>
          <blockquote className="mt-4 mb-5 text-lg leading-relaxed break-words whitespace-pre-line">
            {text}
          </blockquote>
          <div className="mt-auto flex items-center gap-3">
            {image ? (
              <img
                src={imageUrl(image)}
                alt=""
                loading="lazy"
                className="size-11 shrink-0 rounded-full object-cover"
              />
            ) : (
              <Tile className="rounded-full font-display font-bold">
                {[...title.trim()][0]?.toUpperCase()}
              </Tile>
            )}
            <div className="min-w-0 break-words">
              <p className="font-semibold">{title}</p>
              {about && <p className="text-sm text-muted">{about}</p>}
              <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
                <time dateTime={reviewDate}>{formatDate(reviewDate)}</time>
                <ReviewSource {...source} />
              </p>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
