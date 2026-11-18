import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FACETS, type FacetKey, type Selection } from '../lib/facets';
import type { Project } from '../content';

export interface FacetOption {
  value: string;
  /** Results if this option were toggled on, given every other facet's selection. */
  count: number;
  checked: boolean;
}

/**
 * Configurator state lives in the URL query string, so any configuration is a shareable link.
 * Within a facet, selections combine with OR; across facets, with AND.
 */
export function useConfigurator(projects: Project[]) {
  const [params, setParams] = useSearchParams();

  const universe = useMemo(
    () =>
      Object.fromEntries(
        FACETS.map((f) => [f.key, [...new Set(projects.flatMap((p) => f.values(p)))]]),
      ) as Record<FacetKey, string[]>,
    [projects],
  );

  // Ignore unknown values in the URL rather than rendering an impossible state.
  const selected = useMemo(
    () =>
      Object.fromEntries(
        FACETS.map((f) => [f.key, params.getAll(f.key).filter((v) => universe[f.key].includes(v))]),
      ) as Selection,
    [params, universe],
  );

  const matches = useCallback(
    (p: Project, ignore?: FacetKey) =>
      FACETS.every(
        (f) => f.key === ignore || selected[f.key].length === 0 || f.values(p).some((v) => selected[f.key].includes(v)),
      ),
    [selected],
  );

  const results = useMemo(() => projects.filter((p) => matches(p)), [projects, matches]);

  const facets = useMemo(
    () =>
      FACETS.map((f) => ({
        key: f.key,
        label: f.label,
        options: universe[f.key].map<FacetOption>((value) => ({
          value,
          checked: selected[f.key].includes(value),
          count: projects.filter((p) => matches(p, f.key) && f.values(p).includes(value)).length,
        })),
      })),
    [universe, selected, projects, matches],
  );

  const activeCount = FACETS.reduce((n, f) => n + selected[f.key].length, 0);

  const toggle = useCallback(
    (key: FacetKey, value: string) => {
      const next = new URLSearchParams(params);
      const current = selected[key];
      const updated = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
      next.delete(key);
      updated.forEach((v) => next.append(key, v));
      setParams(next, { replace: true });
    },
    [params, selected, setParams],
  );

  const reset = useCallback(() => {
    const next = new URLSearchParams(params);
    FACETS.forEach((f) => next.delete(f.key));
    setParams(next, { replace: true });
  }, [params, setParams]);

  return { facets, results, total: projects.length, activeCount, toggle, reset };
}
