import { useState, useMemo } from 'react';
import type { Stage } from './types';
import { STAGE_ORDER } from './types';
import { useProspects } from './hooks/useProspects';
import CountersStrip from './components/CountersStrip';
import StageSelector from './components/StageSelector';
import CandidateList from './components/CandidateList';
import './App.css';

export default function App() {
  const [selectedStage, setSelectedStage] = useState<Stage>('inquiries');
  const { prospects, loading, loadError, promotingIds, errorIds, promote } =
    useProspects();

  const stageCounts = useMemo(() => {
    const counts = Object.fromEntries(STAGE_ORDER.map(s => [s, 0])) as Record<Stage, number>;
    prospects.forEach(p => { counts[p.stage]++; });
    return counts;
  }, [prospects]);

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title">Mediation Cockpit</h1>
      </header>

      <main className="app-main">
        <CountersStrip />

        <div className="app-panel">
          {loadError && (
            <p className="app-banner app-banner--error" role="alert">
              {loadError} — is the API running on port 3000?
            </p>
          )}
          <StageSelector
            selected={selectedStage}
            counts={stageCounts}
            onChange={setSelectedStage}
          />
          {loading ? (
            <p className="candidate-list__empty" role="status">
              Loading prospects…
            </p>
          ) : (
          <CandidateList
            stage={selectedStage}
            prospects={prospects}
            promotingIds={promotingIds}
            errorIds={errorIds}
            onPromote={promote}
          />
          )}
        </div>
      </main>
    </div>
  );
}
