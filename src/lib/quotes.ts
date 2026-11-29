import { readJson, writeJson } from './storage';

export type QuoteRequest = {
  id: string;
  ownerId: string;
  productSlug: string | null;
  productName: string;
  name: string;
  email: string;
  phone: string;
  quantity: number;
  message: string;
  createdAt: string;
  status: 'Enregistrée';
};

const QUOTES_KEY = 'smg.quotes.v1';
export const GUEST_OWNER = 'guest';

function readAll(): QuoteRequest[] {
  return readJson<QuoteRequest[]>(QUOTES_KEY, []);
}

export function listQuotes(ownerId: string): QuoteRequest[] {
  return readAll()
    .filter((quote) => quote.ownerId === ownerId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function saveQuote(input: Omit<QuoteRequest, 'id' | 'createdAt' | 'status'>): QuoteRequest {
  const quote: QuoteRequest = {
    ...input,
    id: crypto?.randomUUID ? crypto.randomUUID() : `quote-${Date.now()}`,
    createdAt: new Date().toISOString(),
    status: 'Enregistrée',
  };
  writeJson(QUOTES_KEY, [quote, ...readAll()]);
  return quote;
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date(iso));
}
