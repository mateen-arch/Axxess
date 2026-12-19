import { useState, useEffect } from 'react';
import { api } from '../services/api';

/**
 * Fetches active physician names for the currently logged-in agency.
 */
export function useAgencyPhysicians(): string[] {
  const [physicians, setPhysicians] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    api.getPhysicians()
      .then((rows) => {
        if (!cancelled) {
          const list = (Array.isArray(rows) ? rows : [])
            .filter((p: any) => !p.status || String(p.status).toLowerCase() === 'active')
            .map((p: any) => {
              const name = p.fullName || `${p.firstName || ''} ${p.lastName || ''}`.trim();
              if (!name) return '';
              return p.credentials && !name.includes(p.credentials)
                ? `${name}, ${p.credentials}`
                : name;
            })
            .filter(Boolean);
          setPhysicians(Array.from(new Set(list)));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPhysicians([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return physicians;
}
