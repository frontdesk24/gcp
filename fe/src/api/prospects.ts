import type { Prospect } from '../types';
import { mapApiProspect, type ApiProspect } from './mapProspect';

export async function fetchProspects(): Promise<Prospect[]> {
  const res = await fetch('/api/prospects');
  if (!res.ok) {
    throw new Error(`Failed to load prospects: HTTP ${res.status}`);
  }
  const body = (await res.json()) as { prospects: ApiProspect[] };
  return body.prospects.map(mapApiProspect);
}
