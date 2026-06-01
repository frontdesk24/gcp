export const STAGE_ORDER = [
  'inquiries',
  'sightseeing',
  'candidates',
  'contract_negotiation',
] as const;

export type Stage = typeof STAGE_ORDER[number];

export const STAGE_LABELS: Record<Stage, string> = {
  inquiries: 'Inquiries',
  sightseeing: 'Sightseeing',
  candidates: 'Candidates',
  contract_negotiation: 'Contract Negotiation',
};

export type KycStatus = 'pending' | 'in_review' | 'verified' | 'rejected';

export interface Prospect {
  id: string;
  name: string;
  stage: Stage;
  kyc: KycStatus;
  last_activity: string;
}

export interface Counters {
  inquiries: number;
  sightseeing: number;
  candidates: number;
  contract_negotiation: number;
  last_updated_at: string;
}

export function nextStage(stage: Stage): Stage | null {
  const idx = STAGE_ORDER.indexOf(stage);
  return idx < STAGE_ORDER.length - 1 ? STAGE_ORDER[idx + 1] : null;
}
