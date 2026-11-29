export type Country = { code: string; name: string };

/** Pays proposés à l'inscription — mêmes codes que server/engine.mjs. */
export const COUNTRIES: Country[] = [
  { code: 'BF', name: 'Burkina Faso' },
  { code: 'CI', name: "Côte d'Ivoire" },
  { code: 'SN', name: 'Sénégal' },
  { code: 'ML', name: 'Mali' },
  { code: 'NE', name: 'Niger' },
  { code: 'TG', name: 'Togo' },
  { code: 'BJ', name: 'Bénin' },
  { code: 'GN', name: 'Guinée' },
  { code: 'CM', name: 'Cameroun' },
  { code: 'GA', name: 'Gabon' },
  { code: 'CG', name: 'Congo-Brazzaville' },
  { code: 'CD', name: 'République démocratique du Congo' },
  { code: 'TD', name: 'Tchad' },
  { code: 'CF', name: 'République centrafricaine' },
  { code: 'GW', name: 'Guinée-Bissau' },
  { code: 'MR', name: 'Mauritanie' },
];

export const DEFAULT_COUNTRY = 'BF';

export function countryName(code?: string | null): string {
  const value = String(code || '').toUpperCase();
  return COUNTRIES.find((entry) => entry.code === value)?.name || COUNTRIES[0].name;
}
