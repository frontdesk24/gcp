import { randomUUID } from "crypto";
import {
  applyKycTransition,
  initialKycStatus,
  mapKycResultStatus,
} from "../domain/kyc-state-machine";
import {
  advancePipelineStage,
  initialPipelineStage,
} from "../domain/pipeline-stage";
import type { AuditEntry, KycStatus, PipelineStage, Prospect } from "../domain/types";
import type { Repositories } from "../repositories/interfaces";
import type { ValidatedPortalEvent } from "../validation/event-schema";

export type ProcessEventResult =
  | { status: "duplicate" }
  | { status: "processed"; prospect_id?: string }
  | { status: "ignored"; reason: string };

export class EventProcessor {
  constructor(private readonly repos: Repositories) {}

  async process(event: ValidatedPortalEvent): Promise<ProcessEventResult> {
    if (await this.repos.processedEvents.exists(event.event_id)) {
      return { status: "duplicate" };
    }

    switch (event.event_type) {
      case "InquiryReceived":
        return this.handleInquiry(event);
      case "KycResultReceived":
        return this.handleKycResult(event);
      case "ReVerificationRequired":
        return this.handleReVerificationRequired(event);
      case "ViewingAttended":
        return this.handleViewing(event);
      case "TenantApprovalReceived":
        return this.handleTenantApproval(event);
      case "ContractSigned":
        return this.handleContractSigned(event);
    }
  }

  private async handleInquiry(
    event: Extract<ValidatedPortalEvent, { event_type: "InquiryReceived" }>
  ): Promise<ProcessEventResult> {
    const existing = await this.repos.prospects.findByExternalId(
      event.external_id
    );

    let prospect: Prospect;
    if (existing) {
      prospect = {
        ...existing,
        last_event_at: this.maxIso(existing.last_event_at, event.occurred_at),
      };
      await this.repos.prospects.save(prospect);
    } else {
      const now = new Date().toISOString();
      prospect = {
        id: randomUUID(),
        external_id: event.external_id,
        email: event.payload.prospect.email,
        first_name: event.payload.prospect.first_name,
        last_name: event.payload.prospect.last_name,
        kyc_status: initialKycStatus(),
        stage: initialPipelineStage(),
        last_event_at: event.occurred_at,
        created_at: now,
      };
      await this.repos.prospects.create(prospect);
      await this.recordKycTransition(
        prospect,
        null,
        prospect.kyc_status,
        event
      );
      await this.repos.counters.increment("inquiries", event.occurred_at);
    }
    await this.repos.processedEvents.markProcessed(event);
    return { status: "processed", prospect_id: prospect.id };
  }

  private async handleKycResult(
    event: Extract<ValidatedPortalEvent, { event_type: "KycResultReceived" }>
  ): Promise<ProcessEventResult> {
    const prospect = await this.repos.prospects.findById(
      event.payload.prospect_id
    );
    if (!prospect) {
      await this.repos.processedEvents.markProcessed(event);
      return { status: "ignored", reason: "prospect_not_found" };
    }

    if (!this.isEventNewer(prospect, event.occurred_at)) {
      await this.repos.processedEvents.markProcessed(event);
      return { status: "ignored", reason: "stale_event" };
    }

    const target = mapKycResultStatus(event.payload.status);
    const transition = applyKycTransition(prospect.kyc_status, target);

    await this.applyTransition(prospect, transition, event);
    await this.repos.processedEvents.markProcessed(event);
    return { status: "processed", prospect_id: prospect.id };
  }

  private async handleViewing(
    event: Extract<ValidatedPortalEvent, { event_type: "ViewingAttended" }>
  ): Promise<ProcessEventResult> {
    const prospect = await this.repos.prospects.findById(
      event.payload.prospect_id
    );
    if (!prospect) {
      await this.repos.processedEvents.markProcessed(event);
      return { status: "ignored", reason: "prospect_not_found" };
    }

    if (this.isEventNewer(prospect, event.occurred_at)) {
      await this.repos.prospects.save(
        this.advanceProspectStage(prospect, "sightseeing", event.occurred_at)
      );
    }

    await this.repos.counters.increment("sightseeing", event.occurred_at);
    await this.repos.processedEvents.markProcessed(event);
    return { status: "processed", prospect_id: prospect.id };
  }

  private async handleReVerificationRequired(
    event: Extract<ValidatedPortalEvent, { event_type: "ReVerificationRequired" }>
  ): Promise<ProcessEventResult> {
    const prospect = await this.repos.prospects.findById(
      event.payload.prospect_id
    );
    if (!prospect) {
      await this.repos.processedEvents.markProcessed(event);
      return { status: "ignored", reason: "prospect_not_found" };
    }

    if (!this.isEventNewer(prospect, event.occurred_at)) {
      await this.repos.processedEvents.markProcessed(event);
      return { status: "ignored", reason: "stale_event" };
    }

    const transition = applyKycTransition(
      prospect.kyc_status,
      "re_verification_required",
      { explicitReVerification: true }
    );
    await this.applyTransition(prospect, transition, event);
    await this.repos.processedEvents.markProcessed(event);
    return { status: "processed", prospect_id: prospect.id };
  }

  private async handleTenantApproval(
    event: Extract<
      ValidatedPortalEvent,
      { event_type: "TenantApprovalReceived" }
    >
  ): Promise<ProcessEventResult> {
    const prospect = await this.repos.prospects.findById(
      event.payload.prospect_id
    );
    if (!prospect) {
      await this.repos.processedEvents.markProcessed(event);
      return { status: "ignored", reason: "prospect_not_found" };
    }

    if (this.isEventNewer(prospect, event.occurred_at)) {
      await this.repos.prospects.save(
        this.advanceProspectStage(prospect, "candidates", event.occurred_at)
      );
    }

    await this.repos.counters.increment("candidates", event.occurred_at);
    await this.repos.processedEvents.markProcessed(event);
    return { status: "processed", prospect_id: prospect.id };
  }

  private async handleContractSigned(
    event: Extract<ValidatedPortalEvent, { event_type: "ContractSigned" }>
  ): Promise<ProcessEventResult> {
    for (const signerId of event.payload.signer_ids) {
      const prospect = await this.repos.prospects.findById(signerId);
      if (!prospect) continue;
      await this.repos.prospects.save(
        this.advanceProspectStage(
          prospect,
          "contract_negotiation",
          event.occurred_at
        )
      );
    }

    await this.repos.counters.increment(
      "contract_negotiation",
      event.occurred_at
    );
    await this.repos.processedEvents.markProcessed(event);
    return { status: "processed" };
  }

  private advanceProspectStage(
    prospect: Prospect,
    target: PipelineStage,
    occurredAt: string
  ): Prospect {
    return {
      ...prospect,
      stage: advancePipelineStage(prospect.stage, target),
      last_event_at: this.maxIso(prospect.last_event_at, occurredAt),
    };
  }

  private async applyTransition(
    prospect: Prospect,
    transition: ReturnType<typeof applyKycTransition>,
    event: ValidatedPortalEvent
  ): Promise<void> {
    const updated: Prospect = {
      ...prospect,
      kyc_status: transition.nextStatus,
      last_event_at: this.maxIso(prospect.last_event_at, event.occurred_at),
    };
    await this.repos.prospects.save(updated);

    if (transition.applied) {
      await this.recordKycTransition(
        updated,
        prospect.kyc_status,
        transition.nextStatus,
        event
      );
    }
  }

  private async recordKycTransition(
    prospect: Prospect,
    from: KycStatus | null,
    to: KycStatus,
    event: ValidatedPortalEvent
  ): Promise<void> {
    const entry: AuditEntry = {
      id: randomUUID(),
      prospect_id: prospect.id,
      event_id: event.event_id,
      from_status: from,
      to_status: to,
      event_type: event.event_type,
      occurred_at: event.occurred_at,
      created_at: new Date().toISOString(),
    };
    await this.repos.audit.append(entry);
  }

  private isEventNewer(prospect: Prospect, occurredAt: string): boolean {
    return new Date(occurredAt) >= new Date(prospect.last_event_at);
  }

  private maxIso(a: string, b: string): string {
    return new Date(a) >= new Date(b) ? a : b;
  }
}
