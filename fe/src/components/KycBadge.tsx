import type { KycStatus } from '../types';

const LABEL: Record<KycStatus, string> = {
  pending: 'Pending',
  in_review: 'In Review',
  verified: 'Verified',
  rejected: 'Rejected',
};

interface Props {
  status: KycStatus;
}

export default function KycBadge({ status }: Props) {
  return (
    <span
      className={`kyc-badge kyc-badge--${status}`}
      role="status"
      aria-label={`KYC: ${LABEL[status]}`}
    >
      {LABEL[status]}
    </span>
  );
}
