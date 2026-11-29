import { ArrowLeft, ArrowRight, Check, Mail } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { ProductCard } from '../components/ProductCard';
import { formatPrice, getCategory, getProduct, products } from '../data/products';
import { site } from '../data/site';
import { href, useRoute } from '../lib/router';
import { useQuoteDialog } from '../lib/quote-dialog';

export function ProductPage() {
  const route = useRoute();
  const slug = route.path.replace('/produits/', '');
  const product = getProduct(slug);
  const { openQuote } = useQuoteDialog();

  if (!product) {
    return (
      <section className="section">
        <div className="container empty-state">
          <h1>Produit introuvable</h1>
          <p>Cette référence n’existe pas ou n’est plus disponible dans le catalogue.</p>
          <a className="btn btn--primary" href={href('/produits')}>
            Retour au catalogue
          </a>
        </div>
      </section>
    );
  }

  const category = getCategory(product.category);
  const related = products
    .filter((item) => item.category === product.category && item.slug !== product.slug)
    .concat(products.filter((item) => item.category !== product.category))
    .slice(0, 3);

  return (
    <section className="section section--tight">
      <div className="container">
        <nav className="breadcrumb" aria-label="Fil d’Ariane">
          <a href={href('/')}>Accueil</a>
          <span>/</span>
          <a href={href('/produits')}>Catalogue</a>
          <span>/</span>
          <a href={href(`/produits?cat=${category.id}`)}>{category.shortName}</a>
        </nav>

        <div className="product-detail">
          <div className="product-detail__media">
            <SafeImage src={product.image} alt={product.name} loading="eager" />
          </div>
          <div className="product-detail__body">
            <span className="eyebrow">{category.name}</span>
            <h1>{product.name}</h1>
            <p className="product-detail__intro">{product.description}</p>
            <p className="product-detail__price">{formatPrice(product.price)}</p>
            <p className="product-detail__price-note">
              Le tarif dépend de la configuration, de la quantité et de la livraison. Demandez un
              devis pour recevoir une proposition chiffrée.
            </p>

            <ul className="product-detail__highlights">
              {product.highlights.map((highlight) => (
                <li key={highlight}>
                  <Check size={16} aria-hidden="true" />
                  {highlight}
                </li>
              ))}
            </ul>

            <div className="product-detail__actions">
              <button className="btn btn--primary" type="button" onClick={() => openQuote(product)}>
                Demander un devis
              </button>
              <a className="btn btn--outline" href={href('/contact')}>
                <Mail size={17} aria-hidden="true" />
                Contacter un conseiller
              </a>
            </div>

            <div className="product-detail__notes">
              <p>{product.longDescription}</p>
              <p className="muted small">
                Les caractéristiques techniques précises et la fiche constructeur sont communiquées
                avec le devis, selon le modèle disponible.
              </p>
            </div>
          </div>
        </div>

        <div className="product-detail__back">
          <a className="text-link" href={href('/produits')}>
            <ArrowLeft size={16} aria-hidden="true" />
            Retour au catalogue
          </a>
          <span className="muted small">
            Une question ? Écrivez-nous à <a href={`mailto:${site.email}`}>{site.email}</a>
          </span>
        </div>

        <div className="section-head section-head--spaced">
          <div>
            <span className="eyebrow">À découvrir aussi</span>
            <h2>Produits associés</h2>
          </div>
          <a className="text-link" href={href('/produits')}>
            Tout le catalogue
            <ArrowRight size={16} aria-hidden="true" />
          </a>
        </div>
        <div className="product-grid">
          {related.map((item) => (
            <ProductCard key={item.slug} product={item} />
          ))}
        </div>
      </div>
    </section>
  );
}
