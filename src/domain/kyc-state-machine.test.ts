import { describe, expect, it } from "vitest";
import { applyKycTransition } from "./kyc-state-machine";

describe("KYC state machine", () => {
  it("allows forward transitions", () => {
    expect(applyKycTransition("pending", "in_review").applied).toBe(true);
    expect(applyKycTransition("in_review", "verified").applied).toBe(true);
  });

  it("blocks regression from verified to in_review", () => {
    const result = applyKycTransition("verified", "in_review");
    expect(result.applied).toBe(false);
    expect(result.reason).toBe("monotonic_violation");
    expect(result.nextStatus).toBe("verified");
  });

  it("blocks switching between final states", () => {
    const result = applyKycTransition("verified", "rejected");
    expect(result.applied).toBe(false);
    expect(result.reason).toBe("monotonic_violation");
    expect(result.nextStatus).toBe("verified");
  });

  it("allows explicit re_verification_required from verified", () => {
    const result = applyKycTransition("verified", "re_verification_required", {
      explicitReVerification: true,
    });
    expect(result.applied).toBe(true);
    expect(result.nextStatus).toBe("re_verification_required");
  });
});
