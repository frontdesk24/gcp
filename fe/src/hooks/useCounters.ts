import { useState, useEffect, useCallback } from 'react';
import type { Counters } from '../types';

export type CounterState =
  | { status: 'loading' }
  | { status: 'ok'; data: Counters; fetchedAt: number; stale: boolean }
  | { status: 'error'; error: string };

export function useCounters(refreshMs = 15_000) {
  const [state, setState] = useState<CounterState>({ status: 'loading' });

  const doFetch = useCallback(async () => {
    try {
      const res = await fetch('/api/cockpit/counters');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: Counters = await res.json();
      setState({ status: 'ok', data, fetchedAt: Date.now(), stale: false });
    } catch (e) {
      setState(prev => {
        if (prev.status === 'ok') {
          return { ...prev, stale: true };
        }
        return { status: 'error', error: (e as Error).message };
      });
    }
  }, []);

  useEffect(() => {
    doFetch();
    const id = setInterval(doFetch, refreshMs);
    return () => clearInterval(id);
  }, [doFetch, refreshMs]);

  return state;
}
