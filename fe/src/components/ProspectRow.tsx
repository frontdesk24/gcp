import type { Prospect } from '../types';
import { nextStage, STAGE_LABELS } from '../types';
import KycBadge from './KycBadge';

interface Props {
  prospect: Prospect;
  isPromoting: boolean;
  hasError: boolean;
  onPromote: (id: string) => void;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ProspectRow({ prospect, isPromoting, hasError, onPromote }: Props) {
  const next = nextStage(prospect.stage);

  return (
    <tr className={`prospect-row${hasError ? ' prospect-row--error' : ''}`}>
      <td className="prospect-row__name">{prospect.name}</td>
      <td><KycBadge status={prospect.kyc} /></td>
      <td className="prospect-row__activity">
        <time dateTime={prospect.last_activity}>{formatDate(prospect.last_activity)}</time>
      </td>
      <td className="prospect-row__action">
        {hasError && (
          <span className="prospect-row__error-msg" role="alert" aria-live="assertive">
            Promote failed — rolled back
          </span>
        )}
        {next ? (
          <button
            className="btn btn--promote"
            onClick={() => onPromote(prospect.id)}
            disabled={isPromoting}
            aria-busy={isPromoting}
            aria-label={`Promote ${prospect.name} to ${STAGE_LABELS[next]}`}
          >
            {isPromoting ? 'Promoting…' : `→ ${STAGE_LABELS[next]}`}
          </button>
        ) : (
          <span className="prospect-row__final" aria-label="No further stage">—</span>
        )}
      </td>
    </tr>
  );
}
