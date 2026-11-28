const numberFormatter = new Intl.NumberFormat('fr-FR');

export function money(value: number | null | undefined): string {
  const amount = Number(value || 0);
  return numberFormatter.format(Math.round(amount));
}

export function fcfa(value: number | null | undefined): string {
  return `${money(value)} FCFA`;
}

export function signedFcfa(value: number | null | undefined): string {
  const amount = Number(value || 0);
  const sign = amount > 0 ? '+' : amount < 0 ? '−' : '';
  return `${sign}${money(Math.abs(amount))} FCFA`;
}

export function formatDate(iso: string | null | undefined, withTime = true): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const day = date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
  if (!withTime) return day;
  const time = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return `${day} · ${time}`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export function todayInput(): string {
  return new Date().toISOString().slice(0, 10);
}

export const METHOD_LABELS: Record<string, string> = {
  orange_money: 'Orange Money',
  moov_money: 'Moov Money',
  wave: 'Wave',
  virement: 'Virement bancaire',
};

export const CATEGORY_LABELS: Record<string, string> = {
  all: 'Tout',
  purchase: 'Achats',
  machine: 'Machines',
  earning: 'Revenus',
  deposit: 'Recharges',
  withdrawal: 'Retraits',
  bonus: 'Bonus',
  referral: 'Parrainage',
};

export const STATUS_LABELS: Record<string, string> = {
  pending: 'En attente',
  approved: 'Validée',
  rejected: 'Refusée',
  paid: 'Payée',
  completed: 'Terminée',
  active: 'Active',
};

export const TRANSACTION_LABELS: Record<string, string> = {
  deposit: 'Recharge',
  withdrawal: 'Retrait',
  purchase: 'Achat machine',
  earning: 'Revenus',
  bonus: 'Bonus',
  referral: 'Commission',
  adjustment: 'Ajustement',
};
