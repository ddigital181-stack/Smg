export const phoneCountries = [
  { code: '+225', name: 'Côte d’Ivoire' },
  { code: '+221', name: 'Sénégal' },
  { code: '+226', name: 'Burkina Faso' },
  { code: '+223', name: 'Mali' },
  { code: '+228', name: 'Togo' },
  { code: '+229', name: 'Bénin' },
  { code: '+237', name: 'Cameroun' },
  { code: '+33', name: 'France' },
] as const;

export function countryName(code: string): string {
  return phoneCountries.find((country) => country.code === code)?.name ?? code;
}
