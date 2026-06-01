import type { KycStatus } from "./types";

/** Monotonic rank — higher means further along the lifecycle. */
const STATUS_RANK: Record<KycStatus, number> = {
  pending: 0,
  in_review: 1,
  re_verification_required: 1,
  verified: 2,
  rejected: 2,
};

const FINAL_STATES: ReadonlySet<KycStatus> = new Set(["verified", "rejected"]);

export interface KycTransitionResult {
  nextStatus: KycStatus;
  applied: boolean;
  reason?: string;
}

export function mapKycResultStatus(
  result: "verified" | "rejected" | "manual_review"
): KycStatus {
  switch (result) {
    case "verified":
      return "verified";
    case "rejected":
      return "rejected";
    case "manual_review":
      return "in_review";
  }
}

/**
 * Applies a KYC transition while enforcing monotonicity.
 * Final states (verified/rejected) cannot regress unless explicitly
 * moving to re_verification_required.
 */
export function applyKycTransition(
  current: KycStatus,
  target: KycStatus,
  options?: { explicitReVerification?: boolean }
): KycTransitionResult {
  if (current === target) {
    return { nextStatus: current, applied: false, reason: "already_in_state" };
  }

  if (target === "re_verification_required") {
    if (!options?.explicitReVerification) {
      return {
        nextStatus: current,
        applied: false,
        reason: "re_verification_must_be_explicit",
      };
    }
    return { nextStatus: target, applied: true };
  }

  if (FINAL_STATES.has(current) && FINAL_STATES.has(target)) {
    return {
      nextStatus: current,
      applied: false,
      reason: "monotonic_violation",
    };
  }

  if (FINAL_STATES.has(current) && STATUS_RANK[target] < STATUS_RANK[current]) {
    return {
      nextStatus: current,
      applied: false,
      reason: "monotonic_violation",
    };
  }

  if (STATUS_RANK[target] < STATUS_RANK[current]) {
    return {
      nextStatus: current,
      applied: false,
      reason: "monotonic_violation",
    };
  }

  return { nextStatus: target, applied: true };
}

export function initialKycStatus(): KycStatus {
  return "pending";
}
