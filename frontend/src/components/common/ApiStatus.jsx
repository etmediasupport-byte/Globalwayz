import { useQuery } from '@tanstack/react-query';
import { getHealth } from '../../services/healthService.js';

export function ApiStatus() {
  const { data, error, isPending } = useQuery({ queryKey: ['health'], queryFn: getHealth });

  if (isPending) return <p role="status">Checking API…</p>;
  if (error) return <p role="alert" className="text-red-700">API unavailable: {error.message}</p>;
  return (
    <p role="status" className="text-emerald-700">
      {data.message} ({data.status})
    </p>
  );
}
