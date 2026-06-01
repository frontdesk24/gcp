import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useProspects } from '../hooks/useProspects';
import type { Prospect } from '../types';

vi.mock('../api/mockPromote', () => ({
  mockPromote: vi.fn(),
}));

import { mockPromote } from '../api/mockPromote';
const mockFn = mockPromote as ReturnType<typeof vi.fn>;

const FIXTURE: Prospect[] = [
  { id: 'PR-001', name: 'Alice B.', stage: 'inquiries',  kyc: 'pending',  last_activity: '2026-05-18T10:00Z' },
  { id: 'PR-002', name: 'Bob C.',   stage: 'candidates', kyc: 'verified', last_activity: '2026-05-18T09:00Z' },
];

beforeEach(() => vi.clearAllMocks());

describe('useProspects – promote with rollback', () => {
  it('moves the prospect to the next stage on success', async () => {
    mockFn.mockResolvedValueOnce(undefined);

    const { result } = renderHook(() => useProspects(FIXTURE));
    expect(result.current.prospects[0].stage).toBe('inquiries');

    await act(async () => {
      await result.current.promote('PR-001');
    });

    expect(result.current.prospects[0].stage).toBe('sightseeing');
    expect(result.current.errorIds.has('PR-001')).toBe(false);
    expect(result.current.promotingIds.has('PR-001')).toBe(false);
  });

  it('rolls back to the original stage on failure', async () => {
    mockFn.mockRejectedValueOnce(new Error('network'));

    const { result } = renderHook(() => useProspects(FIXTURE));
    expect(result.current.prospects[0].stage).toBe('inquiries');

    await act(async () => {
      await result.current.promote('PR-001');
    });

    expect(result.current.prospects[0].stage).toBe('inquiries');
    expect(result.current.errorIds.has('PR-001')).toBe(true);
    expect(result.current.promotingIds.has('PR-001')).toBe(false);
  });

  it('sets promotingIds during the in-flight request', async () => {
    let resolve!: () => void;
    mockFn.mockReturnValueOnce(new Promise<void>(r => { resolve = r; }));

    const { result } = renderHook(() => useProspects(FIXTURE));

    // kick off without awaiting
    act(() => { result.current.promote('PR-001'); });

    // optimistic: stage already moved, promotingIds set
    expect(result.current.prospects[0].stage).toBe('sightseeing');
    expect(result.current.promotingIds.has('PR-001')).toBe(true);

    await act(async () => { resolve(); });

    expect(result.current.promotingIds.has('PR-001')).toBe(false);
  });

  it('does nothing for the last stage (contract_negotiation has no next)', async () => {
    const { result } = renderHook(() => useProspects(FIXTURE));

    await act(async () => {
      await result.current.promote('PR-002'); // candidates → contract_negotiation (valid)
    });

    // now promote again — PR-002 is at contract_negotiation, no next stage
    mockFn.mockResolvedValueOnce(undefined);
    await act(async () => {
      // first find a fixture that IS at contract_negotiation — promote moved PR-002 there
      await result.current.promote('PR-002');
    });

    // stage should stay at contract_negotiation (final stage)
    expect(result.current.prospects[1].stage).toBe('contract_negotiation');
  });
});
