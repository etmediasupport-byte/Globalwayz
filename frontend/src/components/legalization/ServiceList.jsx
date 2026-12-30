import { Link } from 'react-router-dom';
import { PATHS } from '../../constants/paths.js';
import { serviceTypeName } from '../../constants/serviceTypes.js';
import { imageUrl } from '../../utils/images.js';
import { LINK_CARD } from '../sections/cardStyles.js';
import { ServiceIcon } from './ServiceIcon.jsx';

const serviceUrl = ({ slug }) => `${PATHS.LEGALIZATION}/${slug}`;

/** Cards with an icon. Nested services are listed under their parent. */
export function ServiceList({ services }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {services.map((service) => (
        <li key={service.id} className="flex flex-col">
          <Link to={serviceUrl(service)} className={`${LINK_CARD} group flex flex-1 items-center gap-4 p-4`}>
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-mist text-secondary">
              <ServiceIcon name={service.icon} />
            </span>
            <span className="min-w-0">
              <span className="block text-lg leading-snug font-semibold break-words group-hover:underline">
                {service.name}
              </span>
              <span className="text-muted">{serviceTypeName(service.type)}</span>
            </span>
          </Link>
          {service.children?.length > 0 && (
            <ul className="mt-2 ml-9 space-y-1 border-l-2 border-line pl-4">
              {service.children.map((child) => (
                <li key={child.id}>
                  <Link
                    to={serviceUrl(child)}
                    className="inline-block py-1 font-medium text-secondary hover:underline"
                  >
                    {child.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Larger entries with a picture, or the icon when there is none. */
export function FeaturedServices({ services }) {
  return (
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {services.map((service) => (
        <li key={service.id}>
          <Link
            to={serviceUrl(service)}
            className="group flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white transition-colors hover:border-primary"
          >
            {service.thumbnail ? (
              <img
                src={imageUrl(service.thumbnail)}
                alt=""
                loading="lazy"
                className="aspect-16/9 w-full object-cover"
              />
            ) : (
              <span className="flex aspect-16/9 items-center justify-center bg-mist text-secondary">
                <ServiceIcon name={service.icon} className="size-14" />
              </span>
            )}
            <span className="flex-1 p-5">
              <span className="block font-display text-xl font-bold group-hover:underline">
                {service.name}
              </span>
              <span className="mt-1.5 block leading-relaxed text-muted">{service.summary}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
