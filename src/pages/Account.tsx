import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  Copy,
  Eye,
  EyeOff,
  FileText,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings,
  ShieldCheck,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuth, DEMO_NOTE, type StoredUser } from '../lib/auth';
import { formatDate, listQuotes } from '../lib/quotes';
import { countryName, phoneCountries } from '../data/countries';
import { href, navigate, useRoute } from '../lib/router';
import { useQuoteDialog } from '../lib/quote-dialog';

const DEMO_BALANCE = 500;

const sections = [
  { id: 'apercu', label: 'Vue d’ensemble', icon: LayoutDashboard, path: '/compte' },
  { id: 'profil', label: 'Mon profil', icon: UserRound, path: '/compte/profil' },
  { id: 'demandes', label: 'Mes demandes', icon: FileText, path: '/compte/demandes' },
  { id: 'parrainage', label: 'Parrainage', icon: Users, path: '/compte/parrainage' },
  { id: 'parametres', label: 'Paramètres', icon: Settings, path: '/compte/parametres' },
];

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const area = document.createElement('textarea');
      area.value = value;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button className="btn btn--outline btn--sm" type="button" onClick={copy}>
      {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
      {copied ? 'Copié' : label}
    </button>
  );
}

function Overview({ user }: { user: StoredUser }) {
  const quotes = listQuotes(user.id);
  const [hidden, setHidden] = useState(false);
  const { openQuote } = useQuoteDialog();
  const { referredCount } = useAuth();

  const activity = useMemo(() => {
    const events = [
      {
        id: 'account',
        title: 'Compte créé',
        detail: `Bienvenue chez SMG, ${user.name.split(' ')[0]}.`,
        date: user.createdAt,
      },
      ...quotes.slice(0, 4).map((quote) => ({
        id: quote.id,
        title: quote.productSlug ? 'Demande de devis' : 'Message envoyé',
        detail: quote.productName,
        date: quote.createdAt,
      })),
    ];
    return events.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  }, [quotes, user]);

  return (
    <>
      <div className="account-hero">
        <div>
          <span className="eyebrow">Espace client</span>
          <h1>Bonjour {user.name.split(' ')[0]}</h1>
          <p>Retrouvez ici vos informations, vos demandes de devis et votre programme de parrainage.</p>
        </div>
        <button className="btn btn--primary btn--sm" type="button" onClick={() => openQuote()}>
          <Plus size={16} aria-hidden="true" />
          Nouvelle demande
        </button>
      </div>

      <div className="balance-panel">
        <div className="balance-panel__head">
          <span>Solde disponible</span>
          <button
            className="icon-button icon-button--light"
            type="button"
            aria-label={hidden ? 'Afficher le solde' : 'Masquer le solde'}
            onClick={() => setHidden(!hidden)}
          >
            {hidden ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        <strong className="balance-panel__value">
          {hidden ? '••••••' : `${DEMO_BALANCE.toFixed(2)} FCFA`}
        </strong>
        <div className="balance-panel__foot">
          <span>
            <Wallet size={16} aria-hidden="true" />
            Données de démonstration — aucun mouvement réel n’est enregistré.
          </span>
          <a href={href('/produits')} className="balance-panel__link">
            Voir le catalogue
            <ArrowRight size={15} aria-hidden="true" />
          </a>
        </div>
      </div>

      <div className="stat-grid">
        <article className="stat">
          <span>Demandes de devis</span>
          <strong>{quotes.length}</strong>
          <small>enregistrées sur cet appareil</small>
        </article>
        <article className="stat">
          <span>Filleuls</span>
          <strong>{referredCount}</strong>
          <small>comptes créés avec votre code</small>
        </article>
        <article className="stat">
          <span>Membre depuis</span>
          <strong>{formatDate(user.createdAt)}</strong>
          <small>compte de démonstration</small>
        </article>
      </div>

      <div className="account-columns">
        <section className="panel">
          <div className="panel__head">
            <h2>Activité récente</h2>
            <a href={href('/compte/demandes')} className="text-link">
              Tout voir
              <ArrowRight size={15} aria-hidden="true" />
            </a>
          </div>
          {activity.length > 0 ? (
            <ul className="activity">
              {activity.map((event) => (
                <li key={event.id}>
                  <span className="activity__dot" aria-hidden="true" />
                  <div>
                    <strong>{event.title}</strong>
                    <p>{event.detail}</p>
                  </div>
                  <time dateTime={event.date}>{formatDate(event.date)}</time>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Aucune activité pour le moment.</p>
          )}
        </section>

        <section className="panel">
          <div className="panel__head">
            <h2>Mes informations</h2>
            <a href={href('/compte/profil')} className="text-link">
              Modifier
              <ArrowRight size={15} aria-hidden="true" />
            </a>
          </div>
          <dl className="info-list">
            <div>
              <dt>Nom</dt>
              <dd>{user.name}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{user.email}</dd>
            </div>
            <div>
              <dt>Téléphone</dt>
              <dd>{user.phone}</dd>
            </div>
            <div>
              <dt>Pays</dt>
              <dd>{countryName(user.countryCode)}</dd>
            </div>
            <div>
              <dt>Code client</dt>
              <dd>{user.referralCode}</dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="panel">
        <div className="panel__head">
          <h2>Actions rapides</h2>
        </div>
        <div className="quick-grid">
          <button type="button" className="quick" onClick={() => openQuote()}>
            <FileText size={20} aria-hidden="true" />
            <span>Demander un devis</span>
          </button>
          <a className="quick" href={href('/compte/profil')}>
            <UserRound size={20} aria-hidden="true" />
            <span>Modifier mon profil</span>
          </a>
          <a className="quick" href={href('/compte/demandes')}>
            <CalendarDays size={20} aria-hidden="true" />
            <span>Suivre mes demandes</span>
          </a>
          <a className="quick" href={href('/compte/parrainage')}>
            <Users size={20} aria-hidden="true" />
            <span>Parrainer un proche</span>
          </a>
        </div>
      </section>
    </>
  );
}

function Profile({ user }: { user: StoredUser }) {
  const { updateProfile } = useAuth();
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [countryCode, setCountryCode] = useState(user.countryCode);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback(null);
    if (name.trim().length < 2) {
      setFeedback({ type: 'error', text: 'Indiquez votre nom complet.' });
      return;
    }
    const digits = phone.replace(/[^\d]/g, '');
    if (digits.length < 7 || digits.length > 15) {
      setFeedback({ type: 'error', text: 'Numéro de téléphone invalide (7 à 15 chiffres).' });
      return;
    }
    const result = updateProfile({ name, phone, countryCode });
    setFeedback(
      result.ok
        ? { type: 'ok', text: 'Vos informations ont été mises à jour sur cet appareil.' }
        : { type: 'error', text: result.error },
    );
  };

  return (
    <>
      <div className="account-hero">
        <div>
          <span className="eyebrow">Mon profil</span>
          <h1>Mes informations</h1>
          <p>Ces données servent uniquement à pré-remplir vos demandes de devis.</p>
        </div>
      </div>

      <div className="account-columns">
        <section className="panel">
          <div className="panel__head">
            <h2>Identité</h2>
          </div>
          <form className="form" onSubmit={save} noValidate>
            <label className="control">
              <span>Nom complet</span>
              <input value={name} onChange={(event) => setName(event.target.value)} />
            </label>
            <label className="control">
              <span>Adresse email</span>
              <input value={user.email} readOnly />
              <small className="muted">L’adresse email identifie votre compte local.</small>
            </label>
            <label className="control">
              <span>Pays</span>
              <select value={countryCode} onChange={(event) => setCountryCode(event.target.value)}>
                {phoneCountries.map((country) => (
                  <option key={country.code} value={country.code}>
                    {country.name} ({country.code})
                  </option>
                ))}
              </select>
            </label>
            <label className="control">
              <span>Téléphone</span>
              <input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" />
            </label>
            {feedback && (
              <p className={`alert alert--${feedback.type}`} role="status">
                {feedback.text}
              </p>
            )}
            <button className="btn btn--primary" type="submit">
              Enregistrer les modifications
            </button>
          </form>
        </section>

        <section className="panel">
          <div className="panel__head">
            <h2>Récapitulatif</h2>
          </div>
          <div className="avatar-block">
            <div className="avatar" aria-hidden="true">
              {user.name
                .split(' ')
                .map((part) => part.charAt(0))
                .slice(0, 2)
                .join('')
                .toUpperCase()}
            </div>
            <div>
              <strong>{user.name}</strong>
              <p className="muted">{user.email}</p>
            </div>
          </div>
          <dl className="info-list">
            <div>
              <dt>Compte créé le</dt>
              <dd>{formatDate(user.createdAt)}</dd>
            </div>
            <div>
              <dt>Code de parrainage</dt>
              <dd>{user.referralCode}</dd>
            </div>
            <div>
              <dt>Parrainé par</dt>
              <dd>{user.referredBy ?? '—'}</dd>
            </div>
          </dl>
          <p className="form-note">{DEMO_NOTE}</p>
        </section>
      </div>
    </>
  );
}

function Requests({ user }: { user: StoredUser }) {
  const quotes = listQuotes(user.id);
  const { openQuote } = useQuoteDialog();

  return (
    <>
      <div className="account-hero">
        <div>
          <span className="eyebrow">Mes demandes</span>
          <h1>Devis et messages</h1>
          <p>
            Historique des demandes enregistrées depuis cet appareil. Aucune réponse n’est envoyée
            automatiquement.
          </p>
        </div>
        <button className="btn btn--primary btn--sm" type="button" onClick={() => openQuote()}>
          <Plus size={16} aria-hidden="true" />
          Nouvelle demande
        </button>
      </div>

      {quotes.length === 0 ? (
        <div className="empty-state empty-state--panel">
          <h2>Aucune demande enregistrée</h2>
          <p>Parcourez le catalogue et demandez un devis : il apparaîtra ici.</p>
          <a className="btn btn--outline" href={href('/produits')}>
            Parcourir le catalogue
          </a>
        </div>
      ) : (
        <div className="request-list">
          {quotes.map((quote) => (
            <article className="request" key={quote.id}>
              <div className="request__main">
                <span className="badge">{quote.status}</span>
                <h2>{quote.productName}</h2>
                <p>{quote.message || 'Aucune précision supplémentaire.'}</p>
              </div>
              <dl className="request__meta">
                <div>
                  <dt>Date</dt>
                  <dd>{formatDate(quote.createdAt)}</dd>
                </div>
                <div>
                  <dt>Quantité</dt>
                  <dd>{quote.quantity}</dd>
                </div>
                <div>
                  <dt>Contact</dt>
                  <dd>{quote.phone || quote.email}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      )}
    </>
  );
}

function Referral({ user }: { user: StoredUser }) {
  const { referralLink, referredCount } = useAuth();

  return (
    <>
      <div className="account-hero">
        <div>
          <span className="eyebrow">Parrainage</span>
          <h1>Parrainez un proche</h1>
          <p>Partagez votre code : chaque inscription réalisée avec celui-ci est comptabilisée ici.</p>
        </div>
      </div>

      <div className="account-columns">
        <section className="panel">
          <div className="panel__head">
            <h2>Votre code</h2>
          </div>
          <div className="referral-code">{user.referralCode}</div>
          <div className="referral-actions">
            <CopyButton value={user.referralCode} label="Copier le code" />
            <CopyButton value={referralLink} label="Copier le lien" />
          </div>
          <label className="control">
            <span>Lien d’invitation</span>
            <input value={referralLink} readOnly onFocus={(event) => event.target.select()} />
          </label>
          <p className="muted small">
            Le lien ouvre la page d’inscription avec votre code déjà renseigné.
          </p>
        </section>

        <section className="panel">
          <div className="panel__head">
            <h2>Suivi</h2>
          </div>
          <div className="referral-count">
            <strong>{referredCount}</strong>
            <span>filleul{referredCount > 1 ? 's' : ''} inscrit{referredCount > 1 ? 's' : ''}</span>
          </div>
          <ol className="steps">
            <li>Partagez votre code ou votre lien.</li>
            <li>Votre proche crée son compte avec ce code.</li>
            <li>L’inscription est comptabilisée dans cet espace.</li>
          </ol>
          <p className="form-note">
            Le parrainage fonctionne ici en mode démonstration : aucune récompense financière n’est
            versée.
          </p>
        </section>
      </div>
    </>
  );
}

function SettingsPanel({ user }: { user: StoredUser }) {
  const { changePassword, logout } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback(null);
    if (next.length < 6) {
      setFeedback({ type: 'error', text: 'Le nouveau mot de passe doit contenir 6 caractères minimum.' });
      return;
    }
    if (next !== confirm) {
      setFeedback({ type: 'error', text: 'La confirmation ne correspond pas.' });
      return;
    }
    setBusy(true);
    const result = await changePassword(current, next);
    setBusy(false);
    if (!result.ok) {
      setFeedback({ type: 'error', text: result.error });
      return;
    }
    setCurrent('');
    setNext('');
    setConfirm('');
    setFeedback({ type: 'ok', text: 'Mot de passe mis à jour.' });
  };

  return (
    <>
      <div className="account-hero">
        <div>
          <span className="eyebrow">Paramètres</span>
          <h1>Sécurité et compte</h1>
          <p>Gérez votre mot de passe et votre session sur cet appareil.</p>
        </div>
      </div>

      <div className="account-columns">
        <section className="panel">
          <div className="panel__head">
            <h2>Changer le mot de passe</h2>
          </div>
          <form className="form" onSubmit={submit} noValidate>
            <label className="control">
              <span>Mot de passe actuel</span>
              <input
                type="password"
                value={current}
                onChange={(event) => setCurrent(event.target.value)}
                autoComplete="current-password"
              />
            </label>
            <label className="control">
              <span>Nouveau mot de passe</span>
              <input
                type="password"
                value={next}
                onChange={(event) => setNext(event.target.value)}
                autoComplete="new-password"
              />
            </label>
            <label className="control">
              <span>Confirmer le nouveau mot de passe</span>
              <input
                type="password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                autoComplete="new-password"
              />
            </label>
            {feedback && (
              <p className={`alert alert--${feedback.type}`} role="status">
                {feedback.text}
              </p>
            )}
            <button className="btn btn--primary" type="submit" disabled={busy}>
              {busy ? 'Mise à jour…' : 'Mettre à jour'}
            </button>
          </form>
        </section>

        <section className="panel">
          <div className="panel__head">
            <h2>Compte</h2>
          </div>
          <dl className="info-list">
            <div>
              <dt>Email</dt>
              <dd>{user.email}</dd>
            </div>
            <div>
              <dt>Type de compte</dt>
              <dd>Démonstration locale</dd>
            </div>
            <div>
              <dt>Stockage</dt>
              <dd>Navigateur de cet appareil</dd>
            </div>
          </dl>
          <div className="notice">
            <ShieldCheck size={18} aria-hidden="true" />
            <p>{DEMO_NOTE} Aucune donnée n’est transmise à un serveur.</p>
          </div>
          <button
            className="btn btn--outline"
            type="button"
            onClick={() => {
              logout();
              navigate('/');
            }}
          >
            <LogOut size={17} aria-hidden="true" />
            Se déconnecter
          </button>
        </section>
      </div>
    </>
  );
}

export function Account() {
  const { user, ready, logout } = useAuth();
  const route = useRoute();
  const { openQuote } = useQuoteDialog();
  const segment = route.path.replace(/^\/compte/, '').replace(/^\//, '') || 'apercu';

  if (!ready) {
    return (
      <section className="section">
        <div className="container">
          <p className="muted">Chargement de votre espace…</p>
        </div>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="section">
        <div className="container">
          <div className="empty-state empty-state--panel">
            <h1>Connexion requise</h1>
            <p>Connectez-vous pour accéder à votre espace client, ou créez un compte en quelques instants.</p>
            <div className="empty-state__actions">
              <a className="btn btn--primary" href={href('/connexion')}>
                Se connecter
              </a>
              <a className="btn btn--outline" href={href('/inscription')}>
                Créer un compte
              </a>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="section section--tight account">
      <div className="container account__layout">
        <aside className="account-nav">
          <div className="account-nav__identity">
            <div className="avatar avatar--sm" aria-hidden="true">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <strong>{user.name}</strong>
              <span>{user.email}</span>
            </div>
          </div>
          <nav aria-label="Navigation de l’espace client">
            {sections.map(({ id, label, icon: Icon, path }) => (
              <a
                key={id}
                href={href(path)}
                className={segment === id ? 'is-active' : undefined}
                aria-current={segment === id ? 'page' : undefined}
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </a>
            ))}
          </nav>
          <div className="account-nav__actions">
            <button className="btn btn--primary btn--sm btn--full" type="button" onClick={() => openQuote()}>
              Demander un devis
            </button>
            <button
              className="btn btn--ghost btn--sm btn--full"
              type="button"
              onClick={() => {
                logout();
                navigate('/');
              }}
            >
              <LogOut size={16} aria-hidden="true" />
              Déconnexion
            </button>
          </div>
        </aside>

        <div className="account__main">
          {segment === 'profil' && <Profile user={user} />}
          {segment === 'demandes' && <Requests user={user} />}
          {segment === 'parrainage' && <Referral user={user} />}
          {segment === 'parametres' && <SettingsPanel user={user} />}
          {segment !== 'profil' &&
            segment !== 'demandes' &&
            segment !== 'parrainage' &&
            segment !== 'parametres' && <Overview user={user} />}
        </div>
      </div>
    </section>
  );
}
