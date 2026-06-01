import type { Prospect, Stage, KycStatus } from '../types';

export interface ApiProspect {
  id: string;
  external_id: string;
  email: string;
  first_name: string;
  last_name: string;
  kyc_status: string;
  stage: Stage;
  last_event_at: string;
  created_at: string;
}

const KYC_MAP: Record<string, KycStatus> = {
  pending: 'pending',
  in_review: 'in_review',
  verified: 'verified',
  rejected: 'rejected',
  re_verification_required: 'in_review',
};

export function mapApiProspect(p: ApiProspect): Prospect {
  const name = `${p.first_name} ${p.last_name}`.trim() || p.email;
  return {
    id: p.id,
    name,
    stage: p.stage,
    kyc: KYC_MAP[p.kyc_status] ?? 'pending',
    last_activity: p.last_event_at,
  };
}
