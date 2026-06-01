# Cockpit Service

A TypeScript/Node.js service that ingests portal domain events, tracks KYC state for prospects, maintains live cockpit counters, issues invite links, and exposes an immutable audit log.

## Quick start

```bash
npm install
npm run dev        # development with hot reload (port 3000)
# or
npm run build && npm start
npm test
npm run test:all   # backend + frontend
```

Set `PORT` to override the default `3000`.

### Git pre-push hook (run tests before push)

After `git init` (or clone), install hooks once:

```bash
npm run setup:hooks
```

This sets `core.hooksPath` to `.githooks/`. Every `git push` runs `npm run test:all` first; the push is blocked if tests fail.

### Frontend dashboard (`fe/`)

The React UI reads live data from the API (Vite proxies `/api` → `http://localhost:3000`).

```bash
# terminal 1 — API
npm run dev

# terminal 2 — dashboard
cd fe && npm install && npm run dev
```

Open http://localhost:5173 — counters from `GET /cockpit/counters`, prospect table from `GET /prospects` (filtered by stage tab).

## API

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/events` | Ingest portal events (idempotent by `event_id`) — **not** `GET` |
| `GET` | `/cockpit/counters` | Live counters (`<50ms` via pre-aggregation) |
| `GET` | `/prospects` | List all prospects |
| `POST` | `/prospects/:id/invite` | Issue 72h single-use invite token |
| `POST` | `/invites/:token/use` | Consume invite token exactly once (alias: `/prospects/invites/:token/use`) |
| `GET` | `/prospects/:id/audit` | Immutable KYC transition audit log |
| `GET` | `/health` | Health check |

### Sample: ingest inquiry

```bash
curl -X POST http://localhost:3000/events \
  -H "Content-Type: application/json" \
  -d '{
    "event_id": "evt-9c8a-001",
    "event_type": "InquiryReceived",
    "occurred_at": "2026-05-12T08:14:03Z",
    "portal": "ImmoScout",
    "external_id": "IS-99821",
    "payload": {
      "prospect": {
        "email": "lea@example.com",
        "first_name": "Lea",
        "last_name": "M."
      },
      "object_id": "OBJ-21"
    }
  }'
```

### Sample: counters response

```json
{
  "inquiries": 6546,
  "sightseeing": 8287,
  "candidates": 432,
  "contract_negotiation": 6,
  "last_updated_at": "2026-05-18T09:42:11Z"
}
```

## Design decisions

### Event ingestion & idempotency

- Every event is keyed by `event_id`. The `ProcessedEventRepository` stores seen IDs so duplicates are acknowledged without side effects and produce **exactly one** audit entry on first processing.
- Zod validates event shape per `event_type` at the HTTP boundary.

### KYC state machine (monotonic)

States: `pending` → `in_review` → `verified` | `rejected`, plus explicit `re_verification_required`.

- Rank-based monotonicity prevents silent regression (e.g. portal replay moving `verified` → `pending`).
- `KycResultReceived` maps `manual_review` → `in_review`, `verified` / `rejected` accordingly.
- `ReVerificationRequired` is the explicit event for moving a prospect into `re_verification_required`.
- Out-of-order KYC events with `occurred_at` older than `prospect.last_event_at` are ignored (marked processed, no state change).
- Re-verification only applies when explicitly requested (not via accidental replay).

### Counters performance

Counters are **incremented on write** when events arrive, not computed by scanning prospects. `GET /cockpit/counters` is O(1) and stays well under 50ms even at 100k+ prospects.

| Event type | Counter |
|------------|---------|
| `InquiryReceived` | `inquiries` |
| `ViewingAttended` | `sightseeing` |
| `TenantApprovalReceived` | `candidates` |
| `ContractSigned` | `contract_negotiation` |

### Invite links

- UUID token, 72-hour TTL.
- Active invite per prospect within TTL is reused (no duplicate invites).
- `POST /invites/:token/use` marks a token used and rejects a second use with `409`.

### Persistence & PostgreSQL path

Repository interfaces (`ProspectRepository`, `ProcessedEventRepository`, `AuditRepository`, `CounterRepository`, `InviteRepository`) isolate storage. Swap `createInMemoryRepositories()` for Postgres implementations without changing domain logic.

**What to persist in production:**

| Table / store | Purpose |
|---------------|---------|
| `prospects` | Current KYC state, `last_event_at`, profile |
| `processed_events` | Idempotency (`event_id` PK) |
| `audit_log` | Append-only transitions |
| `cockpit_counters` | Single row or materialized aggregates |
| `invite_tokens` | Token, expiry, `used_at` |

Use a DB transaction per event: check idempotency → apply domain logic → append audit → bump counters.

### Project layout

```
src/
  domain/           # Types, KYC FSM
  repositories/   # Interfaces + in-memory impl
  services/       # EventProcessor, InviteService
  validation/     # Zod schemas
  app.ts          # Express routes
  index.ts        # Server entry
```

## Tests

```bash
npm test
```

- **Happy path:** inquiry → KYC → counters → audit → invite reuse
- **Duplicate events:** same `event_id` twice → one counter increment, one audit row
- **Out-of-order:** stale KYC event ignored after newer verification
- **KYC regression:** verified prospect cannot move back to `in_review`
- **Invite use:** issued invite can be consumed once; second use is rejected
- **Re-verification:** explicit event moves a verified prospect to `re_verification_required`

## What I would build next

Given another half-day, I would replace the in-memory repositories with transactional Postgres implementations, add API authentication/rate limiting, and add a replay harness to prove correctness under concurrent duplicate deliveries.
