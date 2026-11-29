import { Mail, MapPin, Clock } from 'lucide-react';
import { href } from '../lib/router';
import { categories } from '../data/products';
import { site } from '../data/site';
import { Logo } from './Logo';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__grid">
        <div className="site-footer__brand">
          <Logo variant="light" />
          <p>{site.description}</p>
          <p className="site-footer__zones">
            Interventions : {site.zones.join(' · ')}
          </p>
        </div>

        <div>
          <h3>Navigation</h3>
          <ul>
            <li><a href={href('/')}>Accueil</a></li>
            <li><a href={href('/produits')}>Catalogue</a></li>
            <li><a href={href('/contact')}>Contact</a></li>
            <li><a href={href('/connexion')}>Connexion</a></li>
            <li><a href={href('/inscription')}>Créer un compte</a></li>
          </ul>
        </div>

        <div>
          <h3>Catalogue</h3>
          <ul>
            {categories.map((category) => (
              <li key={category.id}>
                <a href={href(`/produits?cat=${category.id}`)}>{category.name}</a>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3>Nous joindre</h3>
          <ul className="site-footer__contact">
            <li>
              <MapPin size={17} aria-hidden="true" />
              <span>{site.address}</span>
            </li>
            <li>
              <Mail size={17} aria-hidden="true" />
              <a href={`mailto:${site.email}`}>{site.email}</a>
            </li>
            <li>
              <Clock size={17} aria-hidden="true" />
              <span>{site.hours}</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="container site-footer__bottom">
        <span>© {new Date().getFullYear()} SMG — {site.baseline}</span>
        <span className="site-footer__note">
          Espace client de démonstration : les comptes sont stockés dans votre navigateur.
        </span>
      </div>
    </footer>
  );
}
