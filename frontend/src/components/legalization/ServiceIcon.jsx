import { File } from 'lucide-react';
import { createElement } from 'react';
import { SERVICE_ICONS } from '../../constants/serviceIcons.js';

export const ServiceIcon = ({ name, className = 'size-6' }) =>
  createElement(SERVICE_ICONS[name] ?? File, {
    'aria-hidden': true,
    className: `shrink-0 ${className}`,
    strokeWidth: 1.7,
  });
