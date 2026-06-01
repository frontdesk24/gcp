import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app";
import { createInMemoryRepositories } from "./repositories/in-memory";

function buildTestApp() {
  const repos = createInMemoryRepositories();
  const app = createApp({ repos });
  return { app, repos };
}

function inquiryEvent(overrides: Record<string, unknown> = {}) {
  return {
    event_id: "evt-inquiry-1",
    event_type: "InquiryReceived",
    occurred_at: "2026-05-12T08:14:03Z",
    portal: "ImmoScout",
    external_id: "IS-99821",
    payload: {
      prospect: {
        email: "lea@example.com",
        first_name: "Lea",
        last_name: "M.",
      },
      object_id: "OBJ-21",
    },
    ...overrides,
  };
}

describe("Cockpit Service", () => {
  describe("happy path", () => {
    it("ingests inquiry, advances KYC, updates counters, audit, and invite", async () => {
      const { app } = buildTestApp();

      const inquiryRes = await request(app)
        .post("/events")
        .send(inquiryEvent())
        .expect(202);

      const prospectId = inquiryRes.body.prospect_id as string;
      expect(prospectId).toBeDefined();

      await request(app)
        .post("/events")
        .send({
          event_id: "evt-kyc-1",
          event_type: "KycResultReceived",
          occurred_at: "2026-05-12T09:00:00Z",
          portal: "ImmoScout",
          payload: { prospect_id: prospectId, status: "manual_review" },
        })
        .expect(202);

      await request(app)
        .post("/events")
        .send({
          event_id: "evt-kyc-2",
          event_type: "KycResultReceived",
          occurred_at: "2026-05-12T10:00:00Z",
          portal: "ImmoScout",
          payload: { prospect_id: prospectId, status: "verified" },
        })
        .expect(202);

      await request(app)
        .post("/events")
        .send({
          event_id: "evt-view-1",
          event_type: "ViewingAttended",
          occurred_at: "2026-05-13T08:00:00Z",
          portal: "ImmoScout",
          payload: { prospect_id: prospectId, viewing_id: "V-1" },
        })
        .expect(202);

      const allProspects = await request(app).get("/prospects").expect(200);
      expect(allProspects.body.count).toBe(1);
      expect(allProspects.body.prospects[0].id).toBe(prospectId);

      const counters = await request(app).get("/cockpit/counters").expect(200);
      expect(counters.body).toMatchObject({
        inquiries: 1,
        sightseeing: 1,
        candidates: 0,
        contract_negotiation: 0,
      });
      expect(counters.body.last_updated_at).toBeTruthy();

      const audit = await request(app)
        .get(`/prospects/${prospectId}/audit`)
        .expect(200);

      expect(audit.body.entries).toHaveLength(3);
      expect(audit.body.entries.map((e: { to_status: string }) => e.to_status)).toEqual([
        "pending",
        "in_review",
        "verified",
      ]);

      const invite1 = await request(app)
        .post(`/prospects/${prospectId}/invite`)
        .expect(201);

      const invite2 = await request(app)
        .post(`/prospects/${prospectId}/invite`)
        .expect(200);

      expect(invite2.body.reused).toBe(true);
      expect(invite2.body.token).toBe(invite1.body.token);

      await request(app)
        .post(`/invites/${invite1.body.token}/use`)
        .expect(200);

      await request(app)
        .post(`/invites/${invite1.body.token}/use`)
        .expect(409);
    });
  });

  describe("duplicate events", () => {
    it("processes the same event_id only once (idempotent)", async () => {
      const { app } = buildTestApp();

      const event = inquiryEvent({ event_id: "evt-dup-1" });

      await request(app).post("/events").send(event).expect(202);
      const dup = await request(app).post("/events").send(event).expect(200);

      expect(dup.body.status).toBe("duplicate");

      const counters = await request(app).get("/cockpit/counters").expect(200);
      expect(counters.body.inquiries).toBe(1);

      const inquiryRes = await request(app)
        .post("/events")
        .send(inquiryEvent({ event_id: "evt-inquiry-2", external_id: "IS-2" }))
        .expect(202);

      const audit = await request(app)
        .get(`/prospects/${inquiryRes.body.prospect_id}/audit`)
        .expect(200);

      expect(audit.body.entries).toHaveLength(1);
    });
  });

  describe("out-of-order events", () => {
    it("ignores stale KYC events that would not advance state", async () => {
      const { app } = buildTestApp();

      const inquiryRes = await request(app)
        .post("/events")
        .send(inquiryEvent({ event_id: "evt-oo-1" }))
        .expect(202);

      const prospectId = inquiryRes.body.prospect_id as string;

      await request(app)
        .post("/events")
        .send({
          event_id: "evt-oo-kyc-new",
          event_type: "KycResultReceived",
          occurred_at: "2026-05-12T12:00:00Z",
          portal: "ImmoScout",
          payload: { prospect_id: prospectId, status: "verified" },
        })
        .expect(202);

      const stale = await request(app)
        .post("/events")
        .send({
          event_id: "evt-oo-kyc-old",
          event_type: "KycResultReceived",
          occurred_at: "2026-05-12T08:00:00Z",
          portal: "ImmoScout",
          payload: { prospect_id: prospectId, status: "manual_review" },
        })
        .expect(200);

      expect(stale.body.status).toBe("ignored");

      const audit = await request(app)
        .get(`/prospects/${prospectId}/audit`)
        .expect(200);

      const statuses = audit.body.entries.map(
        (e: { to_status: string }) => e.to_status
      );
      expect(statuses).toEqual(["pending", "verified"]);
    });
  });

  describe("KYC regression", () => {
    it("rejects monotonic violation when replay tries to move verified back to in_review", async () => {
      const { app } = buildTestApp();

      const inquiryRes = await request(app)
        .post("/events")
        .send(inquiryEvent({ event_id: "evt-reg-1" }))
        .expect(202);

      const prospectId = inquiryRes.body.prospect_id as string;

      await request(app)
        .post("/events")
        .send({
          event_id: "evt-reg-verify",
          event_type: "KycResultReceived",
          occurred_at: "2026-05-12T10:00:00Z",
          portal: "ImmoScout",
          payload: { prospect_id: prospectId, status: "verified" },
        })
        .expect(202);

      await request(app)
        .post("/events")
        .send({
          event_id: "evt-reg-replay",
          event_type: "KycResultReceived",
          occurred_at: "2026-05-12T11:00:00Z",
          portal: "ImmoScout",
          payload: { prospect_id: prospectId, status: "manual_review" },
        })
        .expect(202);

      const audit = await request(app)
        .get(`/prospects/${prospectId}/audit`)
        .expect(200);

      const statuses = audit.body.entries.map(
        (e: { to_status: string }) => e.to_status
      );
      expect(statuses).toEqual(["pending", "verified"]);
    });

    it("applies explicit re-verification through event ingestion", async () => {
      const { app } = buildTestApp();

      const inquiryRes = await request(app)
        .post("/events")
        .send(inquiryEvent({ event_id: "evt-reverify-1" }))
        .expect(202);

      const prospectId = inquiryRes.body.prospect_id as string;

      await request(app)
        .post("/events")
        .send({
          event_id: "evt-reverify-verify",
          event_type: "KycResultReceived",
          occurred_at: "2026-05-12T10:00:00Z",
          portal: "ImmoScout",
          payload: { prospect_id: prospectId, status: "verified" },
        })
        .expect(202);

      await request(app)
        .post("/events")
        .send({
          event_id: "evt-reverify-required",
          event_type: "ReVerificationRequired",
          occurred_at: "2026-05-12T11:00:00Z",
          portal: "ImmoScout",
          payload: { prospect_id: prospectId, reason: "document_expired" },
        })
        .expect(202);

      const audit = await request(app)
        .get(`/prospects/${prospectId}/audit`)
        .expect(200);

      const statuses = audit.body.entries.map(
        (e: { to_status: string }) => e.to_status
      );
      expect(statuses).toEqual(["pending", "verified", "re_verification_required"]);
    });
  });
});
