import { useState, useMemo } from 'react';
import type { Stage, Prospect } from '../types';
import { STAGE_LABELS } from '../types';
import ProspectRow from './ProspectRow';

type SortField = 'name' | 'kyc' | 'last_activity';
type SortDir = 'asc' | 'desc';

interface Props {
  stage: Stage;
  prospects: Prospect[];
  promotingIds: Set<string>;
  errorIds: Set<string>;
  onPromote: (id: string) => void;
}

export default function CandidateList({ stage, prospects, promotingIds, errorIds, onPromote }: Props) {
  const [filter, setFilter] = useState('');
  const [sortField, setSortField] = useState<SortField>('last_activity');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const filtered = useMemo(() => {
    const q = filter.toLowerCase();
    return prospects
      .filter(p => p.stage === stage)
      .filter(p => !q || p.name.toLowerCase().includes(q) || p.kyc.includes(q))
      .sort((a, b) => {
        let cmp = 0;
        if (sortField === 'name') cmp = a.name.localeCompare(b.name);
        else if (sortField === 'kyc') cmp = a.kyc.localeCompare(b.kyc);
        else cmp = a.last_activity.localeCompare(b.last_activity);
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [prospects, stage, filter, sortField, sortDir]);

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortDir(d => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  }

  function sortIcon(field: SortField) {
    if (sortField !== field) return ' ↕';
    return sortDir === 'asc' ? ' ↑' : ' ↓';
  }

  const inStage = prospects.filter(p => p.stage === stage).length;

  return (
    <section className="candidate-list" aria-label={`${STAGE_LABELS[stage]} candidates`}>
      <div className="candidate-list__toolbar">
        <label htmlFor="cl-filter" className="sr-only">Filter prospects</label>
        <input
          id="cl-filter"
          type="search"
          className="candidate-list__filter"
          placeholder="Filter by name or KYC status…"
          value={filter}
          onChange={e => setFilter(e.target.value)}
        />
        <span className="candidate-list__count" aria-live="polite">
          {filtered.length} of {inStage} prospect{inStage !== 1 ? 's' : ''}
        </span>
      </div>

      {inStage === 0 ? (
        <div className="candidate-list__empty" role="status">
          No prospects in the <strong>{STAGE_LABELS[stage]}</strong> stage yet.
        </div>
      ) : filtered.length === 0 ? (
        <div className="candidate-list__empty" role="status">
          No prospects match <em>&ldquo;{filter}&rdquo;</em>.
        </div>
      ) : (
        <table className="candidate-list__table">
          <thead>
            <tr>
              <th scope="col">
                <button className="sort-btn" onClick={() => toggleSort('name')} aria-label={`Sort by name${sortIcon('name')}`}>
                  Name{sortIcon('name')}
                </button>
              </th>
              <th scope="col">
                <button className="sort-btn" onClick={() => toggleSort('kyc')} aria-label={`Sort by KYC status${sortIcon('kyc')}`}>
                  KYC Status{sortIcon('kyc')}
                </button>
              </th>
              <th scope="col">
                <button className="sort-btn" onClick={() => toggleSort('last_activity')} aria-label={`Sort by last activity${sortIcon('last_activity')}`}>
                  Last Activity{sortIcon('last_activity')}
                </button>
              </th>
              <th scope="col">Action</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(p => (
              <ProspectRow
                key={p.id}
                prospect={p}
                isPromoting={promotingIds.has(p.id)}
                hasError={errorIds.has(p.id)}
                onPromote={onPromote}
              />
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
