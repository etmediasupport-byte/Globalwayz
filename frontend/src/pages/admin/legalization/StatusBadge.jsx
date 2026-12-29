import { Badge } from '../../../components/ui/Badge.jsx';

export function StatusBadge({ statuses, status }) {
  const { name, tone } = statuses.find(({ id }) => id === status);
  return <Badge tone={tone}>{name}</Badge>;
}
