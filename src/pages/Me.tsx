import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Check,
  ChevronRight,
  Copy,
  Gift,
  Headphones,
  IdCard,
  Layers,
  LogOut,
  Settings,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { Badge, Progress, Spinner } from '../components/ui';
import { countryName } from '../lib/countries';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { fcfa, initials, money } from '../lib/format';

type MenuEntry = { to: string; label: string; hint: string; icon: ReactNode };

const MENU: MenuEntry[] = [
  { to: '/groupe', label: 'Rejoindre le groupe', hint: 'Communauté officielle', icon: <UserPlus size={17} /> },
  { to: '/mes-machines', label: 'Mes machines', hint: 'Parc actif et cycles', icon: <Sparkles size={17} /> },
  { to: '/bonus', label: 'Bonus chance', hint: 'Bonus quotidien simulé', icon: <Gift size={17} /> },
  { to: '/transactions', label: 'Détails des fonds', hint: 'Tous les mouvements', icon: <Wallet size={17} /> },
  { to: '/informations', label: 'Informations personnelles', hint: 'Nom, téléphone et e-mail', icon: <IdCard size={17} /> },
  { to: '/compte-portefeuille', label: 'Compte portefeuille', hint: 'Coordonnées de retrait', icon: <ShieldCheck size={17} /> },
  { to: '/parametres', label: 'Paramètres', hint: 'Mot de passe et session', icon: <Settings size={17} /> },
  { to: '/support', label: 'Service client', hint: 'Aide et FAQ', icon: <Headphones size={17} /> },
];

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* on retombe sur la méthode historique ci-dessous */
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export default function Me() {
  const { user, dashboard, logout, refresh } = useAuth();
  const { push } = useToast();
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  if (!user || !dashboard) return <Spinner />;

  const { vip, wallet, stats } = dashboard;
  const referralLink = `${window.location.origin}/inscription?ref=${user.referralCode}`;

  async function copyLink() {
    const ok = await copyToClipboard(referralLink);
    if (!ok) {
      push('Copie impossible — sélectionnez le lien manuellement.', 'error');
      return;
    }
    setCopied(true);
    push('Lien de parrainage copié.', 'success');
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2400);
  }

  return (
    <div className="stack me-page">
      <section className="me-profile" aria-labelledby="me-profile-name">
        <div className="me-profile-top">
          <div className="avatar avatar-lg">{initials(user.fullName)}</div>
          <div className="me-profile-identity">
            <h1 className="me-profile-name" id="me-profile-name">
              {user.fullName}
            </h1>
            <div className="me-profile-badges">
              <span className="me-id-chip">{user.publicId}</span>
              <Badge tone="vip">{vip.label}</Badge>
              {user.role === 'admin' && <Badge tone="cyan">Administrateur</Badge>}
            </div>
            <p className="me-profile-country">{countryName(user.country)}</p>
          </div>
        </div>

        <div className="me-profile-grid">
          <div className="me-mini-card">
            <span className="me-mini-label">
              <Sparkles size={12} /> Niveau VIP
            </span>
            <b className="me-mini-value">{vip.label}</b>
          </div>
          <div className="me-mini-card">
            <span className="me-mini-label">
              <Users size={12} /> Parrainage
            </span>
            <b className="me-mini-value">{stats.vipMembers > 0 ? 'Actif' : 'Débutant'}</b>
          </div>
          <div className="me-mini-card">
            <span className="me-mini-label">
              <Layers size={12} /> Parrainages
            </span>
            <b className="me-mini-value">{stats.teamSize}</b>
          </div>
          <div className="me-mini-card">
            <span className="me-mini-label">
              <Wallet size={12} /> Solde disponible
            </span>
            <b className="me-mini-value">{fcfa(wallet.balance)}</b>
          </div>
        </div>

        <div className="me-vip-block">
          <div className="me-vip-head">
            <span className="me-vip-title">Progression VIP</span>
            <span className="me-vip-percent">{vip.progress}%</span>
          </div>
          <div className="me-vip-levels">
            <div className="me-vip-level">
              <span>Niveau actuel</span>
              <b>{vip.label}</b>
            </div>
            <div className="me-vip-level">
              <span>Niveau suivant</span>
              <b>{vip.nextLabel || 'Maximum'}</b>
            </div>
          </div>
          <Progress value={vip.progress} />
          <p className="me-vip-note">
            {vip.nextMin
              ? `Encore ${money(vip.remaining)} FCFA d'achats pour atteindre ${vip.nextLabel}.`
              : 'Vous êtes au niveau VIP le plus élevé.'}
          </p>
        </div>

        <div className="me-stats-grid">
          <div className="me-mini-card">
            <span className="me-mini-label">
              <Sparkles size={12} /> Machines actives
            </span>
            <b className="me-mini-value">{stats.activeMachines}</b>
            <span className="me-mini-sub">{stats.totalMachines} au total</span>
          </div>
          <div className="me-mini-card">
            <span className="me-mini-label">
              <Users size={12} /> Membres d'équipe
            </span>
            <b className="me-mini-value">{stats.teamSize}</b>
            <span className="me-mini-sub">{stats.vipMembers} VIP</span>
          </div>
          <div className="me-mini-card">
            <span className="me-mini-label">
              <Layers size={12} /> Revenus d'équipe
            </span>
            <b className="me-mini-value">{fcfa(stats.teamEarnings)}</b>
            <span className="me-mini-sub">Commissions simulées</span>
          </div>
          <div className="me-mini-card">
            <span className="me-mini-label">
              <Bell size={12} /> Notifications
            </span>
            <b className="me-mini-value">{stats.unreadNotifications}</b>
            <span className="me-mini-sub">Non lues</span>
          </div>
        </div>
      </section>

      {/* ---------- CARTE 1 : code de parrainage ---------- */}
      <section className="me-panel me-ref-panel" aria-labelledby="me-ref-title">
        <header className="me-panel-head">
          <span className="me-badge-icon" aria-hidden="true">
            <ShieldCheck size={21} />
          </span>
          <div style={{ minWidth: 0 }}>
            <h2 className="me-panel-title" id="me-ref-title">
              Mon code de parrainage
            </h2>
            <p className="me-panel-sub">Partagez ce lien pour agrandir votre équipe</p>
          </div>
        </header>

        <div className="me-code-box">
          <span className="me-code-label">Code personnel</span>
          <strong className="me-code-value">{user.referralCode}</strong>
        </div>

        <button
          type="button"
          className={`me-copy-btn ${copied ? 'is-copied' : ''}`.trim()}
          onClick={() => void copyLink()}
          aria-label="Copier le lien de parrainage"
        >
          {copied ? <Check size={16} /> : <Copy size={16} />}
          {copied ? 'Lien copié' : 'Copier le lien'}
        </button>

        <div className="me-link-box">
          <span className="me-link-label">Lien d'inscription complet</span>
          <a className="me-link-value" href={referralLink}>
            {referralLink}
          </a>
        </div>
      </section>

      {/* ---------- CARTE 2 : mon compte ---------- */}
      <section className="me-panel me-account-panel" aria-labelledby="me-account-title">
        <header className="me-panel-head">
          <span className="me-badge-icon" aria-hidden="true">
            <Settings size={20} />
          </span>
          <div style={{ minWidth: 0 }}>
            <h2 className="me-panel-title" id="me-account-title">
              Mon compte
            </h2>
            <p className="me-panel-sub">Tous vos raccourcis, une ligne par menu</p>
          </div>
        </header>

        <nav className="me-menu" aria-label="Menus du compte">
          {MENU.map((item) => (
            <Link key={item.to} to={item.to} className="me-menu-row">
              <span className="me-menu-icon" aria-hidden="true">
                {item.icon}
              </span>
              <span className="me-menu-text">
                <span className="me-menu-title">{item.label}</span>
                <span className="me-menu-desc">{item.hint}</span>
              </span>
              <span className="me-menu-arrow" aria-hidden="true">
                <ChevronRight size={18} />
              </span>
            </Link>
          ))}

          {user.role === 'admin' && (
            <Link to="/admin" className="me-menu-row">
              <span className="me-menu-icon" aria-hidden="true">
                <ShieldCheck size={17} />
              </span>
              <span className="me-menu-text">
                <span className="me-menu-title">Espace administrateur</span>
                <span className="me-menu-desc">Gestion complète de la plateforme</span>
              </span>
              <span className="me-menu-arrow" aria-hidden="true">
                <ChevronRight size={18} />
              </span>
            </Link>
          )}

          <button type="button" className="me-menu-row is-danger" onClick={() => void logout()}>
            <span className="me-menu-icon" aria-hidden="true">
              <LogOut size={17} />
            </span>
            <span className="me-menu-text">
              <span className="me-menu-title">Déconnexion</span>
              <span className="me-menu-desc">Fermer la session en cours</span>
            </span>
            <span className="me-menu-arrow" aria-hidden="true">
              <ChevronRight size={18} />
            </span>
          </button>
        </nav>
      </section>
    </div>
  );
}
