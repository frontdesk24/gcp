import { z } from "zod";

const prospectPayloadSchema = z.object({
  email: z.string().email(),
  first_name: z.string().min(1),
  last_name: z.string().min(1),
});

const baseEventSchema = z.object({
  event_id: z.string().min(1),
  occurred_at: z.string().datetime(),
  portal: z.string().min(1),
  external_id: z.string().optional(),
  payload: z.record(z.unknown()),
});

export const portalEventSchema = z.discriminatedUnion("event_type", [
  baseEventSchema.extend({
    event_type: z.literal("InquiryReceived"),
    external_id: z.string().min(1),
    payload: z.object({
      prospect: prospectPayloadSchema,
      object_id: z.string().optional(),
    }),
  }),
  baseEventSchema.extend({
    event_type: z.literal("KycResultReceived"),
    payload: z.object({
      prospect_id: z.string().min(1),
      status: z.enum(["verified", "rejected", "manual_review"]),
    }),
  }),
  baseEventSchema.extend({
    event_type: z.literal("ReVerificationRequired"),
    payload: z.object({
      prospect_id: z.string().min(1),
      reason: z.string().min(1).optional(),
    }),
  }),
  baseEventSchema.extend({
    event_type: z.literal("ViewingAttended"),
    payload: z.object({
      prospect_id: z.string().min(1),
      viewing_id: z.string().min(1),
    }),
  }),
  baseEventSchema.extend({
    event_type: z.literal("TenantApprovalReceived"),
    payload: z.object({
      prospect_id: z.string().min(1),
      object_id: z.string().min(1),
    }),
  }),
  baseEventSchema.extend({
    event_type: z.literal("ContractSigned"),
    payload: z.object({
      envelope_id: z.string().min(1),
      signer_ids: z.array(z.string().min(1)).min(1),
    }),
  }),
]);

export type ValidatedPortalEvent = z.infer<typeof portalEventSchema>;
