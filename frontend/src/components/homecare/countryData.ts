import { Country, State } from 'country-state-city';

export interface CountryInfo {
  name: string;
  code: string;
  dialCode: string;
  states: string[];
}

export const ALL_COUNTRIES: CountryInfo[] = Country.getAllCountries().map((c) => {
  const dialCode = c.phonecode.startsWith('+') ? c.phonecode : `+${c.phonecode.split(',')[0].trim()}`;
  return {
    name: c.name,
    code: dialCode,
    dialCode,
    states: State.getStatesOfCountry(c.isoCode).map((s) => s.name),
  };
});

export function getCountryByName(name: string): CountryInfo | undefined {
  const clean = String(name || '').trim().toLowerCase();
  if (!clean) return undefined;
  return ALL_COUNTRIES.find((c) => c.name.toLowerCase() === clean);
}

export function getStatesForCountry(name: string): string[] {
  return getCountryByName(name)?.states || [];
}

export function getDialCodeForCountry(name: string): string {
  return getCountryByName(name)?.dialCode || '+1';
}
