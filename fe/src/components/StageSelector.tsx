import type { Stage } from '../types';
import { STAGE_ORDER, STAGE_LABELS } from '../types';

interface Props {
  selected: Stage;
  counts: Record<Stage, number>;
  onChange: (stage: Stage) => void;
}

export default function StageSelector({ selected, counts, onChange }: Props) {
  return (
    <nav className="stage-selector" role="tablist" aria-label="Select pipeline stage">
      {STAGE_ORDER.map(stage => (
        <button
          key={stage}
          role="tab"
          aria-selected={stage === selected}
          className={`stage-tab${stage === selected ? ' stage-tab--active' : ''}`}
          onClick={() => onChange(stage)}
        >
          {STAGE_LABELS[stage]}
          <span
            className="stage-tab__count"
            aria-label={`${counts[stage]} prospect${counts[stage] !== 1 ? 's' : ''}`}
          >
            {counts[stage]}
          </span>
        </button>
      ))}
    </nav>
  );
}
