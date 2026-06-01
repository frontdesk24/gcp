export type KycStatus =
  | "pending"
  | "in_review"
  | "verified"
  | "rejected"
  | "re_verification_required";

/** Funnel stage aligned with cockpit counter buckets. */
export type PipelineStage =
  | "inquiries"
  | "sightseeing"
  | "candidates"
  | "contract_negotiation";

export type PortalEventType =
  | "InquiryReceived"
  | "KycResultReceived"
  | "ReVerificationRequired"
  | "ViewingAttended"
  | "TenantApprovalReceived"
  | "ContractSigned";

export interface PortalEvent {
  event_id: string;
  event_type: PortalEventType;
  occurred_at: string;
  portal: string;
  external_id?: string;
  payload: Record<string, unknown>;
}

export interface Prospect {
  id: string;
  external_id: string;
  email: string;
  first_name: string;
  last_name: string;
  kyc_status: KycStatus;
  stage: PipelineStage;
  last_event_at: string;
  created_at: string;
}

export interface AuditEntry {
  id: string;
  prospect_id: string;
  event_id: string;
  from_status: KycStatus | null;
  to_status: KycStatus;
  event_type: PortalEventType;
  occurred_at: string;
  created_at: string;
}

export interface InviteToken {
  token: string;
  prospect_id: string;
  expires_at: string;
  used_at: string | null;
  created_at: string;
}

export interface CockpitCounters {
  inquiries: number;
  sightseeing: number;
  candidates: number;
  contract_negotiation: number;
  last_updated_at: string;
}
