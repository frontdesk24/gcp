import type { Stage } from '../types';

function buildEventBody(id: string, stage: Stage) {
  const base = {
    event_id: crypto.randomUUID(),
    occurred_at: new Date().toISOString(),
    portal: 'Cockpit',
  };
  if (stage === 'inquiries') {
    return { ...base, event_type: 'ViewingAttended', payload: { prospect_id: id, viewing_id: crypto.randomUUID() } };
  }
  if (stage === 'sightseeing') {
    return { ...base, event_type: 'TenantApprovalReceived', payload: { prospect_id: id, object_id: 'OBJ-cockpit' } };
  }
  return { ...base, event_type: 'ContractSigned', payload: { envelope_id: crypto.randomUUID(), signer_ids: [id] } };
}

export async function mockPromote(id: string, stage: Stage): Promise<void> {
  const res = await fetch('/api/events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildEventBody(id, stage)),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Promote failed: ${res.status} — ${text}`);
  }
}
