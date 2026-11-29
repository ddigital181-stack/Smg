import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Product } from '../data/products';

type QuoteDialogValue = {
  product: Product | null;
  isOpen: boolean;
  openQuote: (product?: Product | null) => void;
  closeQuote: () => void;
};

const QuoteDialogContext = createContext<QuoteDialogValue | null>(null);

export function QuoteDialogProvider({ children }: { children: ReactNode }) {
  const [product, setProduct] = useState<Product | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const openQuote = useCallback((next?: Product | null) => {
    setProduct(next ?? null);
    setIsOpen(true);
  }, []);

  const closeQuote = useCallback(() => setIsOpen(false), []);

  const value = useMemo(
    () => ({ product, isOpen, openQuote, closeQuote }),
    [product, isOpen, openQuote, closeQuote],
  );

  return <QuoteDialogContext.Provider value={value}>{children}</QuoteDialogContext.Provider>;
}

export function useQuoteDialog(): QuoteDialogValue {
  const context = useContext(QuoteDialogContext);
  if (!context) throw new Error('useQuoteDialog doit être utilisé dans QuoteDialogProvider.');
  return context;
}
