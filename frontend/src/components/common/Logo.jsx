import { Link } from 'react-router-dom';
import horizontalLogo from '../../assets/images/logo-horizontal.webp';
import { PATHS } from '../../constants/paths.js';

export function Logo({ className = 'h-12' }) {
  return (
    <Link to={PATHS.HOME} className="inline-block shrink-0">
      <img
        src={horizontalLogo}
        alt="Globalwayz home"
        width="1019"
        height="200"
        className={`${className} w-auto`}
      />
    </Link>
  );
}
