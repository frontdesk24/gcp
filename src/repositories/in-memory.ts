import type {
  AuditEntry,
  CockpitCounters,
  InviteToken,
  PortalEvent,
  Prospect,
} from "../domain/types";
import type {
  AuditRepository,
  CounterRepository,
  InviteRepository,
  ProcessedEventRepository,
  ProspectRepository,
  Repositories,
} from "./interfaces";

export function createInMemoryRepositories(): Repositories {
  const prospects = new Map<string, Prospect>();
  const prospectsByExternal = new Map<string, string>();
  const processedEventIds = new Set<string>();
  const auditByProspect = new Map<string, AuditEntry[]>();
  const invites = new Map<string, InviteToken>();

  let counters: CockpitCounters = {
    inquiries: 0,
    sightseeing: 0,
    candidates: 0,
    contract_negotiation: 0,
    last_updated_at: new Date(0).toISOString(),
  };

  const prospectRepo: ProspectRepository = {
    async findAll() {
      return [...prospects.values()];
    },
    async findById(id) {
      return prospects.get(id) ?? null;
    },
    async findByExternalId(externalId) {
      const id = prospectsByExternal.get(externalId);
      if (!id) return null;
      return prospects.get(id) ?? null;
    },
    async save(prospect) {
      prospects.set(prospect.id, prospect);
      prospectsByExternal.set(prospect.external_id, prospect.id);
    },
    async create(prospect) {
      prospects.set(prospect.id, prospect);
      prospectsByExternal.set(prospect.external_id, prospect.id);
    },
  };

  const processedEventsRepo: ProcessedEventRepository = {
    async exists(eventId) {
      return processedEventIds.has(eventId);
    },
    async markProcessed(event) {
      processedEventIds.add(event.event_id);
    },
  };

  const auditRepo: AuditRepository = {
    async append(entry) {
      const list = auditByProspect.get(entry.prospect_id) ?? [];
      list.push(entry);
      auditByProspect.set(entry.prospect_id, list);
    },
    async findByProspectId(prospectId) {
      return [...(auditByProspect.get(prospectId) ?? [])];
    },
  };

  const counterRepo: CounterRepository = {
    async get() {
      return { ...counters };
    },
    async increment(field, at) {
      counters = {
        ...counters,
        [field]: counters[field] + 1,
        last_updated_at: at,
      };
    },
  };

  const inviteRepo: InviteRepository = {
    async findActiveByProspectId(prospectId, now) {
      for (const invite of invites.values()) {
        if (
          invite.prospect_id === prospectId &&
          !invite.used_at &&
          new Date(invite.expires_at) > now
        ) {
          return invite;
        }
      }
      return null;
    },
    async save(invite) {
      invites.set(invite.token, invite);
    },
    async findByToken(token) {
      return invites.get(token) ?? null;
    },
    async markUsed(token, usedAt) {
      const invite = invites.get(token);
      if (invite) {
        invites.set(token, { ...invite, used_at: usedAt });
      }
    },
  };

  return {
    prospects: prospectRepo,
    processedEvents: processedEventsRepo,
    audit: auditRepo,
    counters: counterRepo,
    invites: inviteRepo,
  };
}
