import { useState, useEffect } from 'react';
import { api } from '../services/api';

/**
 * Fetches active branch names for the currently logged-in agency.
 */
export function useAgencyBranches(): string[] {
  const [branches, setBranches] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    api.getAgencyBranches()
      .then((result) => {
        if (!cancelled) {
          setBranches(
            (result.branches || [])
              .filter((b) => b.isActive)
              .map((b) => b.name)
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          setBranches([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return branches;
}
