import { useState, useEffect, useCallback } from 'react';
import type { Prospect } from '../types';
import { nextStage } from '../types';
import { mockPromote } from '../api/mockPromote';
import { fetchProspects } from '../api/prospects';

export function useProspects(initial?: Prospect[]) {
  const [prospects, setProspects] = useState<Prospect[]>(initial ?? []);
  const [loading, setLoading] = useState(initial === undefined);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [promotingIds, setPromotingIds] = useState<Set<string>>(new Set());
  const [errorIds, setErrorIds] = useState<Set<string>>(new Set());

  const reload = useCallback(async () => {
    const data = await fetchProspects();
    setProspects(data);
    setLoadError(null);
    return data;
  }, []);

  useEffect(() => {
    if (initial !== undefined) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await fetchProspects();
        if (!cancelled) {
          setProspects(data);
          setLoadError(null);
        }
      } catch (e) {
        if (!cancelled) {
          setLoadError(e instanceof Error ? e.message : 'Failed to load prospects');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initial]);

  const promote = async (id: string) => {
    const original = prospects.find(p => p.id === id);
    if (!original) return;
    const next = nextStage(original.stage);
    if (!next) return;

    setProspects(prev => prev.map(p => (p.id === id ? { ...p, stage: next } : p)));
    setPromotingIds(prev => new Set([...prev, id]));
    setErrorIds(prev => {
      const s = new Set(prev);
      s.delete(id);
      return s;
    });

    try {
      await mockPromote(id, original.stage);
      if (initial === undefined) {
        await reload();
      }
    } catch {
      setProspects(prev => prev.map(p => (p.id === id ? { ...p, stage: original.stage } : p)));
      setErrorIds(prev => new Set([...prev, id]));
    } finally {
      setPromotingIds(prev => {
        const s = new Set(prev);
        s.delete(id);
        return s;
      });
    }
  };

  return { prospects, loading, loadError, promotingIds, errorIds, promote, reload };
}
