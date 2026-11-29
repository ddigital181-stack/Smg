/**
 * Informations de l'entreprise.
 * À personnaliser avec les coordonnées réelles de SMG avant mise en production :
 * ces valeurs sont utilisées dans l'en-tête, le pied de page et les formulaires.
 */
export const site = {
  name: 'SMG',
  tagline: 'SunSeeker',
  baseline: 'Équipements solaires',
  description:
    "SMG accompagne les particuliers, les entreprises et les exploitations agricoles dans le choix, la fourniture et l'installation de leurs équipements solaires.",
  email: 'contact@smg-solaire.com',
  phone: '+225 00 00 00 00 00',
  phoneDisplay: '+225 00 00 00 00 00',
  address: 'Abidjan, Côte d’Ivoire',
  hours: 'Lundi – Samedi, 8h00 – 18h00',
  zones: ['Côte d’Ivoire', 'Sénégal', 'Burkina Faso', 'Mali'],
} as const;

/** Construit un lien mailto pré-rempli (seul canal d'envoi sans serveur). */
export function mailtoLink(subject: string, lines: string[]): string {
  const body = lines.filter(Boolean).join('\n');
  return `mailto:${site.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
