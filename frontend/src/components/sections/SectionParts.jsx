import { Link } from 'react-router-dom';
import { imageUrl } from '../../utils/images.js';

const STYLES = {
  primary: 'bg-primary text-background hover:bg-secondary',
  outline: 'border border-primary text-primary hover:bg-mist',
};

function SectionButton({ label, href, style, isNewTab }) {
  const className = `inline-flex min-h-12 items-center justify-center rounded-lg px-6 py-2 text-center font-semibold transition-colors ${STYLES[style]}`;
  if (isNewTab) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {label}
      </a>
    );
  }
  // Pages of this website, and other sections of this page.
  if (/^[/#]/.test(href)) {
    return (
      <Link to={href} className={className}>
        {label}
      </Link>
    );
  }
  return (
    <a href={href} className={className}>
      {label}
    </a>
  );
}

/** buttons: [{ id, label, href, style, isNewTab }]. The API only sends safe addresses. */
export function SectionButtons({ buttons, className = '' }) {
  if (buttons.length === 0) return null;
  return (
    <div className={`flex flex-wrap gap-3 ${className}`}>
      {buttons.map((button) => (
        <SectionButton key={button.id} {...button} />
      ))}
    </div>
  );
}

/** One picture in its own shape, or several next to each other. images: [{ src, alt }] */
export function SectionImages({ images, className = '' }) {
  if (images.length === 0) return null;
  if (images.length === 1) {
    const [{ src, alt }] = images;
    return (
      <img
        src={imageUrl(src)}
        alt={alt}
        loading="lazy"
        className={`max-h-[36rem] max-w-full rounded-2xl ${className}`}
      />
    );
  }
  return (
    <ul className={`grid gap-4 sm:grid-cols-2 ${images.length > 2 ? 'lg:grid-cols-3' : ''} ${className}`}>
      {images.map(({ src, alt }, index) => (
        <li key={index}>
          <img
            src={imageUrl(src)}
            alt={alt}
            loading="lazy"
            className="aspect-4/3 w-full rounded-2xl object-cover"
          />
        </li>
      ))}
    </ul>
  );
}

/** A white box that stays readable on every background. */
export const LightBox = ({ className = '', ...props }) => (
  <div
    className={`on-light rounded-2xl border border-line bg-white p-5 text-primary sm:p-7 ${className}`}
    {...props}
  />
);
