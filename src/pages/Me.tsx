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
import { Badge, Progress, Spinner, StatCard } from '../components/ui';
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
      <section className="profile-hero">
        <div className="profile-top">
          <div className="avatar avatar-lg">{initials(user.fullName)}</div>
          <div style={{ minWidth: 0 }}>
            <div className="hero-name">{user.fullName}</div>
            <div className="hero-meta">
              <span>{user.publicId}</span>
              <Badge tone="vip">{vip.label}</Badge>
              {user.role === 'admin' && <Badge tone="cyan">Administrateur</Badge>}
            </div>
          </div>
        </div>

        <div className="profile-grid">
          <div>
            <span>Niveau VIP</span>
            <b>{vip.label}</b>
          </div>
          <div>
            <span>Niveau de parrainage</span>
            <b>{stats.vipMembers > 0 ? 'Actif' : 'Débutant'}</b>
          </div>
          <div>
            <span>Parrainages</span>
            <b>{stats.teamSize}</b>
          </div>
          <div>
            <span>Solde</span>
            <b>{fcfa(wallet.balance)}</b>
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <div className="row-between" style={{ marginBottom: 6 }}>
            <span className="muted small">Progression vers {vip.nextLabel || 'le niveau maximum'}</span>
            <span className="muted small">{vip.progress}%</span>
          </div>
          <Progress value={vip.progress} />
          <div className="muted small" style={{ marginTop: 6 }}>
            {vip.nextMin
              ? `Encore ${money(vip.remaining)} FCFA d'achats pour atteindre ${vip.nextLabel}.`
              : 'Vous êtes au niveau VIP le plus élevé.'}
          </div>
        </div>
      </section>

      <div className="stat-grid">
        <StatCard label="Machines actives" value={String(stats.activeMachines)} icon={<Sparkles size={13} />} sub={`${stats.totalMachines} au total`} />
        <StatCard label="Membres d'équipe" value={String(stats.teamSize)} icon={<Layers size={13} />} sub={`${stats.vipMembers} VIP`} />
        <StatCard label="Revenus équipe" value={fcfa(stats.teamEarnings)} icon={<Users size={13} />} sub="Commissions simulées" />
        <StatCard label="Notifications" value={String(stats.unreadNotifications)} icon={<Bell size={13} />} sub="Non lues" />
      </div>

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
