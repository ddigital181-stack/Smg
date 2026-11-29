import {
  ArrowRight,
  ClipboardCheck,
  LifeBuoy,
  Mail,
  MapPin,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Wrench,
} from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { ProductCard } from '../components/ProductCard';
import { ContactForm } from '../components/ContactForm';
import { categories, countByCategory, products } from '../data/products';
import { site } from '../data/site';
import { href } from '../lib/router';

const advantages = [
  {
    icon: ShieldCheck,
    title: 'Matériel sélectionné',
    text: 'Nous privilégions des équipements documentés, adaptés au climat et à la qualité du réseau local.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Étude de dimensionnement',
    text: 'La configuration est calculée à partir de votre consommation réelle, pas d’un modèle standard.',
  },
  {
    icon: Wrench,
    title: 'Installation et mise en service',
    text: 'Pose, raccordement et vérifications réalisés par notre équipe ou votre installateur partenaire.',
  },
  {
    icon: LifeBuoy,
    title: 'Suivi après-vente',
    text: 'Un interlocuteur identifié pour la maintenance, les pièces et les questions techniques.',
  },
];

export function Home() {
  const popular = products.filter((product) => product.popular).slice(0, 4);

  return (
    <>
      <section className="hero">
        <div className="container hero__inner">
          <div className="hero__copy">
            <span className="eyebrow">Énergie solaire · Afrique de l’Ouest</span>
            <h1>L’énergie solaire, sans compromis sur la qualité.</h1>
            <p className="hero__lead">
              SMG conçoit et fournit des équipements solaires pour l’habitat, le commerce et les
              sites isolés : panneaux, onduleurs hybrides, batteries et kits complets.
            </p>
            <div className="hero__actions">
              <a className="btn btn--primary" href={href('/produits')}>
                Découvrir nos produits
                <ArrowRight size={18} aria-hidden="true" />
              </a>
              <a className="btn btn--outline" href={href('/contact')}>
                Nous contacter
              </a>
            </div>
            <ul className="hero__points">
              <li>Devis gratuit et personnalisé</li>
              <li>Matériel livré et documenté</li>
              <li>Accompagnement technique</li>
            </ul>
          </div>
          <div className="hero__media">
            <SafeImage
              src={`${import.meta.env.BASE_URL}images/hero-installation.jpg`}
              alt="Installation de panneaux solaires sur la toiture d’une maison"
              loading="eager"
            />
            <div className="hero__caption">
              <Sun size={18} aria-hidden="true" />
              <span>Installations résidentielles et professionnelles</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container about">
          <div className="about__text">
            <span className="eyebrow">Notre entreprise</span>
            <h2>Un partenaire solaire, du choix du matériel à la mise en service.</h2>
            <p>
              {site.description} Nous travaillons avec des particuliers, des commerces, des
              exploitations agricoles et des entreprises qui souhaitent produire et stocker leur
              propre électricité.
            </p>
            <p>
              Notre approche est simple : comprendre votre besoin, dimensionner une installation
              cohérente, fournir du matériel dont nous maîtrisons la provenance et rester
              disponibles après la pose. Aucune promesse de rendement n’est avancée sans étude
              préalable de votre site.
            </p>
            <a className="text-link" href={href('/produits')}>
              Consulter le catalogue
              <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>
          <div className="about__panel">
            <h3>Ce que nous prenons en charge</h3>
            <ul>
              <li>
                <ClipboardCheck size={18} aria-hidden="true" />
                Analyse du besoin et de la consommation
              </li>
              <li>
                <SlidersHorizontal size={18} aria-hidden="true" />
                Choix des panneaux, de l’onduleur et du stockage
              </li>
              <li>
                <Wrench size={18} aria-hidden="true" />
                Fourniture, pose et raccordement
              </li>
              <li>
                <LifeBuoy size={18} aria-hidden="true" />
                Suivi, maintenance et pièces de rechange
              </li>
            </ul>
            <p className="muted small">
              Zones d’intervention : {site.zones.join(', ')}.
            </p>
          </div>
        </div>
      </section>

      <section className="section section--muted" id="categories">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Catalogue</span>
              <h2>Nos familles de produits</h2>
              <p className="section-head__lead">
                Six catégories pour couvrir une installation complète, du module solaire au câblage.
              </p>
            </div>
            <a className="text-link" href={href('/produits')}>
              Tout le catalogue
              <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>

          <div className="category-grid">
            {categories.map((category) => (
              <a className="category-card" key={category.id} href={href(`/produits?cat=${category.id}`)}>
                <div className="category-card__media">
                  <SafeImage src={category.image} alt={category.name} />
                </div>
                <div className="category-card__body">
                  <h3>{category.name}</h3>
                  <p>{category.description}</p>
                  <span className="category-card__meta">
                    {countByCategory(category.id)} produit{countByCategory(category.id) > 1 ? 's' : ''}
                    <ArrowRight size={15} aria-hidden="true" />
                  </span>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Pourquoi SMG</span>
              <h2>Une installation bien pensée se voit dans la durée</h2>
            </div>
          </div>
          <div className="advantage-grid">
            {advantages.map(({ icon: Icon, title, text }) => (
              <article className="advantage" key={title}>
                <span className="advantage__icon">
                  <Icon size={20} aria-hidden="true" />
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--muted">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Sélection</span>
              <h2>Produits populaires</h2>
              <p className="section-head__lead">
                Les références les plus demandées par nos clients. Les prix sont communiqués sur
                devis, selon la configuration et la disponibilité.
              </p>
            </div>
            <a className="text-link" href={href('/produits')}>
              Voir plus de produits
              <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>
          <div className="product-grid">
            {popular.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        </div>
      </section>

      <section className="section" id="contact">
        <div className="container contact">
          <div className="contact__info">
            <span className="eyebrow">Contact</span>
            <h2>Parlons de votre projet solaire</h2>
            <p>
              Décrivez-nous votre besoin : nous revenons vers vous avec une proposition adaptée et
              un devis détaillé.
            </p>
            <ul className="contact__list">
              <li>
                <Mail size={18} aria-hidden="true" />
                <div>
                  <span>Email</span>
                  <a href={`mailto:${site.email}`}>{site.email}</a>
                </div>
              </li>
              <li>
                <MapPin size={18} aria-hidden="true" />
                <div>
                  <span>Adresse</span>
                  <strong>{site.address}</strong>
                </div>
              </li>
            </ul>
            <a className="text-link" href={href('/contact')}>
              Voir toutes nos coordonnées
              <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>
          <div className="contact__card">
            <ContactForm />
          </div>
        </div>
      </section>
    </>
  );
}
