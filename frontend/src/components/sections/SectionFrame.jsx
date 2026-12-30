import { sectionBackground } from '../../utils/sectionBackground.js';
import { ServiceIcon } from '../legalization/ServiceIcon.jsx';
import { SectionButtons, SectionImages } from './SectionParts.jsx';

/**
 * What every section shares: background, icon, title, subtitle, description, pictures and buttons.
 * layout, on wide screens: "stacked", "split" with the title beside the content, or "media" with the
 *         pictures beside everything else.
 */
export function SectionFrame({ id, section, title, layout = 'stacked', children }) {
  const { className, style } = sectionBackground(section.background);
  const { icon, subtitle, description, images } = section;
  const isSplit = layout === 'split' && Boolean(children);
  const hasHead = Boolean(title || subtitle || description || icon);
  const buttons = <SectionButtons buttons={section.buttons} className={hasHead || !isSplit ? 'mt-8' : ''} />;

  const head = (
    <div className={isSplit ? 'min-w-0' : 'max-w-3xl'}>
      {icon && <ServiceIcon name={icon} className="mb-4 size-9 text-secondary" />}
      {title && (
        <h2 className="text-3xl font-extrabold tracking-tight break-words sm:text-4xl">{title}</h2>
      )}
      {subtitle && <p className="mt-3 text-xl leading-snug font-medium break-words">{subtitle}</p>}
      {description && (
        <p className="mt-4 text-lg leading-relaxed break-words whitespace-pre-line text-muted">
          {description}
        </p>
      )}
      {isSplit && buttons}
    </div>
  );

  if (layout === 'media' && images.length > 0) {
    return (
      <section id={id} className={className} style={style}>
        <div className="mx-auto grid max-w-6xl items-center gap-x-14 gap-y-8 px-5 py-10 sm:py-14 lg:grid-cols-2">
          <div className={`min-w-0 space-y-4 ${section.imageSide === 'right' ? 'lg:order-2' : ''}`}>
            {images.map((image, index) => (
              <SectionImages key={index} images={[image]} className="w-full object-cover" />
            ))}
          </div>
          <div className="min-w-0">
            {hasHead && head}
            {children && <div className={hasHead ? 'mt-6' : ''}>{children}</div>}
            {buttons}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id={id} className={className} style={style}>
      <div className="mx-auto max-w-6xl px-5 py-10 sm:py-14">
        <div className={isSplit ? 'grid gap-x-16 gap-y-8 lg:grid-cols-[1fr_1.6fr]' : ''}>
          {(hasHead || isSplit) && head}
          {children && (
            <div className={`min-w-0 ${!isSplit && hasHead ? 'mt-8' : ''}`}>{children}</div>
          )}
        </div>
        <SectionImages images={images} className={hasHead || children ? 'mt-8' : ''} />
        {!isSplit && buttons}
      </div>
    </section>
  );
}
