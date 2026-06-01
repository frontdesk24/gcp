import { useCounters } from '../hooks/useCounters';
import CounterCard from './CounterCard';
import { STAGE_LABELS } from '../types';

export default function CountersStrip() {
  const state = useCounters();

  if (state.status === 'loading') {
    return (
      <div className="counters-strip" role="status" aria-label="Loading counters">
        {[0, 1, 2, 3].map(i => (
          <div key={i} className="counter-card counter-card--skeleton" aria-hidden="true" />
        ))}
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="counters-strip counters-strip--error" role="alert">
        Counters unavailable — {state.error}
      </div>
    );
  }

  if (state.status !== 'ok') return null;

  const { data, fetchedAt, stale } = state;

  return (
    <div className="counters-strip">
      <CounterCard label={STAGE_LABELS.inquiries}            count={data.inquiries}            fetchedAt={fetchedAt} stale={stale} />
      <CounterCard label={STAGE_LABELS.sightseeing}          count={data.sightseeing}          fetchedAt={fetchedAt} stale={stale} />
      <CounterCard label={STAGE_LABELS.candidates}           count={data.candidates}           fetchedAt={fetchedAt} stale={stale} />
      <CounterCard label={STAGE_LABELS.contract_negotiation} count={data.contract_negotiation} fetchedAt={fetchedAt} stale={stale} />
    </div>
  );
}
