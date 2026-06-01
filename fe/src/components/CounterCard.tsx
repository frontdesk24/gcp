import { useEffect, useState } from 'react';

interface Props {
  label: string;
  count: number;
  fetchedAt: number;
  stale?: boolean;
}

function timeAgo(ts: number): string {
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  return `${Math.floor(s / 3600)}h ago`;
}

export default function CounterCard({ label, count, fetchedAt, stale }: Props) {
  const [, tick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => tick(n => n + 1), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="counter-card" role="region" aria-label={`${label} counter`}>
      <span className="counter-card__count">{count.toLocaleString()}</span>
      <span className="counter-card__label">{label}</span>
      <span className={`counter-card__age${stale ? ' counter-card__age--stale' : ''}`} aria-live="polite">
        {stale ? '⚠ ' : ''}updated {timeAgo(fetchedAt)}
      </span>
    </div>
  );
}
