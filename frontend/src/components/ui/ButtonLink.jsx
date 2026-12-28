import { Link } from 'react-router-dom';

const VARIANTS = {
  primary: 'bg-primary text-white hover:bg-secondary',
  teal: 'bg-teal text-primary hover:bg-white focus-visible:outline-white',
  outline: 'border border-primary text-primary hover:bg-mist',
};

export function ButtonLink({ variant = 'primary', className = '', ...props }) {
  return (
    <Link
      className={`inline-flex min-h-12 items-center justify-center rounded-lg px-6 font-semibold transition-colors ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}
