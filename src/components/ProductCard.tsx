import { ArrowRight } from 'lucide-react';
import { formatPrice, getCategory, type Product } from '../data/products';
import { href } from '../lib/router';
import { useQuoteDialog } from '../lib/quote-dialog';
import { SafeImage } from './SafeImage';

export function ProductCard({ product }: { product: Product }) {
  const category = getCategory(product.category);
  const { openQuote } = useQuoteDialog();

  return (
    <article className="product-card">
      <a className="product-card__media" href={href(`/produits/${product.slug}`)} tabIndex={-1} aria-hidden="true">
        <SafeImage src={product.image} alt={product.name} />
      </a>
      <div className="product-card__body">
        <span className="eyebrow">{category.shortName}</span>
        <h3>
          <a href={href(`/produits/${product.slug}`)}>{product.name}</a>
        </h3>
        <p>{product.description}</p>
        <span className="product-card__price">{formatPrice(product.price)}</span>
        <div className="product-card__actions">
          <a className="btn btn--outline btn--sm" href={href(`/produits/${product.slug}`)}>
            Voir le produit
            <ArrowRight size={16} aria-hidden="true" />
          </a>
          <button
            className="btn btn--primary btn--sm"
            type="button"
            onClick={() => openQuote(product)}
          >
            Demander un devis
          </button>
        </div>
      </div>
    </article>
  );
}
