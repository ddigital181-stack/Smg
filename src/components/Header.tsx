import { useEffect, useState } from 'react';
import { Menu, UserRound, X } from 'lucide-react';
import { Logo } from './Logo';
import { href, useRoute } from '../lib/router';
import { useAuth } from '../lib/auth';
import { useQuoteDialog } from '../lib/quote-dialog';

const links = [
  { label: 'Accueil', to: '/' },
  { label: 'Catalogue', to: '/produits' },
  { label: 'Contact', to: '/contact' },
];

export function Header() {
  const route = useRoute();
  const { user } = useAuth();
  const { openQuote } = useQuoteDialog();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [route.path]);

  useEffect(() => {
    document.body.classList.toggle('no-scroll', open);
    return () => document.body.classList.remove('no-scroll');
  }, [open]);

  const accountLink = user ? '/compte' : '/connexion';
  const accountLabel = user ? 'Mon espace' : 'Connexion';

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Logo />

        <nav className="site-nav" aria-label="Navigation principale">
          {links.map((link) => (
            <a
              key={link.to}
              href={href(link.to)}
              className={route.path === link.to ? 'is-active' : undefined}
              aria-current={route.path === link.to ? 'page' : undefined}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="site-header__actions">
          <a className="ghost-link" href={href(accountLink)}>
            <UserRound size={18} aria-hidden="true" />
            <span className="ghost-link__label">{accountLabel}</span>
          </a>
          <button className="btn btn--primary btn--sm" type="button" onClick={() => openQuote()}>
            Demander un devis
          </button>
                    <button
            className="btn btn--primary btn--sm mobile-cta"
            type="button"
            onClick={() => openQuote()}
          >
            Devis
          </button>
          <button className="icon-button menu-toggle"
            type="button"
            aria-label="Ouvrir le menu"
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <Menu size={22} />
          </button>
        </div>
      </div>

      {open && (
        <div className="drawer-layer" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            className="drawer-backdrop"
            type="button"
            aria-label="Fermer le menu"
            onClick={() => setOpen(false)}
          />
          <div className="drawer">
            <div className="drawer__head">
              <Logo />
              <button
                className="icon-button"
                type="button"
                aria-label="Fermer le menu"
                onClick={() => setOpen(false)}
              >
                <X size={22} />
              </button>
            </div>
            <nav className="drawer__nav" aria-label="Navigation mobile">
              {links.map((link) => (
                <a key={link.to} href={href(link.to)} onClick={() => setOpen(false)}>
                  {link.label}
                </a>
              ))}
              <a href={href(accountLink)} onClick={() => setOpen(false)}>
                {accountLabel}
              </a>
            </nav>
            <button
              className="btn btn--primary"
              type="button"
              onClick={() => {
                setOpen(false);
                openQuote();
              }}
            >
              Demander un devis
            </button>
            <p className="drawer__foot">
              {user ? `Connecté en tant que ${user.name}` : 'Un conseiller vous répond sous 48 h ouvrées.'}
            </p>
          </div>
        </div>
      )}
    </header>
  );
}
