import { useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { categories, getCategory, products, type CategoryId } from '../data/products';
import { useRoute } from '../lib/router';

const isCategory = (value: string | null): value is CategoryId =>
  Boolean(value) && categories.some((category) => category.id === value);

export function Catalogue() {
  const route = useRoute();
  const queryString = route.query.toString();
  const [active, setActive] = useState<CategoryId | 'all'>('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const category = route.query.get('cat');
    setActive(isCategory(category) ? category : 'all');
  }, [queryString, route.query]);

  const results = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory = active === 'all' || product.category === active;
      if (!matchesCategory) return false;
      if (!needle) return true;
      const categoryName = getCategory(product.category).name.toLowerCase();
      return (
        product.name.toLowerCase().includes(needle) ||
        product.description.toLowerCase().includes(needle) ||
        categoryName.includes(needle)
      );
    });
  }, [active, search]);

  const reset = () => {
    setActive('all');
    setSearch('');
  };

  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="eyebrow">Catalogue</span>
          <h1>Équipements solaires</h1>
          <p>
            Panneaux, onduleurs, batteries, kits, régulateurs et accessoires. Filtrez par famille ou
            recherchez une référence, puis demandez un devis pour obtenir le prix et la fiche
            technique.
          </p>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <div className="catalogue-toolbar">
            <div className="search-field">
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Rechercher un produit…"
                aria-label="Rechercher un produit"
              />
              {search && (
                <button type="button" aria-label="Effacer la recherche" onClick={() => setSearch('')}>
                  <X size={16} />
                </button>
              )}
            </div>
            <p className="catalogue-count" aria-live="polite">
              {results.length} produit{results.length > 1 ? 's' : ''} affiché
              {results.length > 1 ? 's' : ''}
            </p>
          </div>

          <div className="filters" role="group" aria-label="Filtrer par catégorie">
            <button
              type="button"
              className={active === 'all' ? 'chip is-active' : 'chip'}
              onClick={() => setActive('all')}
            >
              Toutes les catégories
            </button>
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                className={active === category.id ? 'chip is-active' : 'chip'}
                onClick={() => setActive(category.id)}
              >
                {category.name}
              </button>
            ))}
          </div>

          {results.length > 0 ? (
            <div className="product-grid product-grid--catalogue">
              {results.map((product) => (
                <ProductCard key={product.slug} product={product} />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <h2>Aucun produit ne correspond</h2>
              <p>Essayez un autre mot-clé ou revenez à l’ensemble du catalogue.</p>
              <button className="btn btn--outline" type="button" onClick={reset}>
                Réinitialiser les filtres
              </button>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
