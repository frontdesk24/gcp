import type {
  AuditEntry,
  CockpitCounters,
  InviteToken,
  PortalEvent,
  Prospect,
} from "../domain/types";

export interface ProspectRepository {
  findAll(): Promise<Prospect[]>;
  findById(id: string): Promise<Prospect | null>;
  findByExternalId(externalId: string): Promise<Prospect | null>;
  save(prospect: Prospect): Promise<void>;
  create(prospect: Prospect): Promise<void>;
}

export interface ProcessedEventRepository {
  exists(eventId: string): Promise<boolean>;
  markProcessed(event: PortalEvent): Promise<void>;
}

export interface AuditRepository {
  append(entry: AuditEntry): Promise<void>;
  findByProspectId(prospectId: string): Promise<AuditEntry[]>;
}

export interface CounterRepository {
  get(): Promise<CockpitCounters>;
  increment(
    field: keyof Omit<CockpitCounters, "last_updated_at">,
    at: string
  ): Promise<void>;
}

export interface InviteRepository {
  findActiveByProspectId(prospectId: string, now: Date): Promise<InviteToken | null>;
  save(invite: InviteToken): Promise<void>;
  findByToken(token: string): Promise<InviteToken | null>;
  markUsed(token: string, usedAt: string): Promise<void>;
}

export interface Repositories {
  prospects: ProspectRepository;
  processedEvents: ProcessedEventRepository;
  audit: AuditRepository;
  counters: CounterRepository;
  invites: InviteRepository;
}
