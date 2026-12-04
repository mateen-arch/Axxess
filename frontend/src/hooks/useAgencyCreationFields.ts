import { useEffect, useState } from 'react';
import { api } from '../services/api';

export interface AgencyCreationFieldSettings {
  hiddenFields: string[];
  requiredFields: string[];
  configured: boolean;
}

const EMPTY: AgencyCreationFieldSettings = { hiddenFields: [], requiredFields: [], configured: false };

export function useAgencyCreationFields(entity: string, defaultRequired: string[] = []) {
  const [settings, setSettings] = useState<AgencyCreationFieldSettings>(EMPTY);
  useEffect(() => {
    let active = true;
    api.getAgencyFormConfig(entity)
      .then(result => { if (active) setSettings({ ...result.configuration, configured: result.configured }); })
      .catch(() => { if (active) setSettings(EMPTY); });
    return () => { active = false; };
  }, [entity]);
  const isVisible = (field: string) => !settings.hiddenFields.includes(field);
  const isRequired = (field: string) => settings.configured ? settings.requiredFields.includes(field) : defaultRequired.includes(field);
  return { settings, isVisible, isRequired };
}
