import { Badge } from '../../../../components/ui/Badge.jsx';
import { STAGES } from '../statuses.js';

/** status: { name, stage } */
export const CaseStatus = ({ status }) => (
  <Badge tone={STAGES.find(({ id }) => id === status.stage).tone}>{status.name}</Badge>
);
