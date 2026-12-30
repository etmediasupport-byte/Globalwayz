import { Badge } from '../ui/Badge.jsx';

const TONES = {
  NEW: 'waiting',
  WAITING: 'waiting',
  WORKING: 'busy',
  COMPLETED: 'good',
  CLOSED: 'quiet',
};

/** status: { name, description, stage } */
export const StatusText = ({ status: { name, description, stage } }) => (
  <>
    <Badge tone={TONES[stage]}>{name}</Badge>
    {description && <p className="mt-2 text-muted">{description}</p>}
  </>
);
