import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSearchParams } from 'react-router-dom';
import {
  BadgeCheck,
  Bell,
  Copy,
  Gift,
  Headphones,
  IdCard,
  Layers,
  LogOut,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { Badge, Card, Notice, Progress, Spinner, StatCard } from '../components/ui';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { fcfa, initials, money } from '../lib/format';

const MENU = [
  { to: '/support', label: 'Rejoindre le groupe', icon: <Users size={16} />, hint: 'Communauté officielle' },
  { to: '/mes-machines', label: 'Mes machines', icon: <Sparkles size={16} />, hint: 'Parc actif et cycles' },
  { to: '/bonus', label: 'Bonus chance', icon: <Gift size={16} />, hint: 'Bonus quotidien simulé' },
  { to: '/transactions', label: 'Détails des fonds', icon: <Wallet size={16} />, hint: 'Tous les mouvements' },
  { to: '/informations', label: 'Informations personnelles', icon: <IdCard size={16} />, hint: 'Nom, téléphone, e-mail' },
  { to: '/compte-portefeuille', label: 'Compte portefeuille', icon: <BadgeCheck size={16} />, hint: 'Coordonnées de retrait' },
  { to: '/parametres', label: 'Paramètres', icon: <Settings size={16} />, hint: 'Mot de passe et session' },
  { to: '/support', label: 'Service client', icon: <Headphones size={16} />, hint: 'Aide et FAQ' },
];

export default function Me() {
  const { user, dashboard, logout, refresh } = useAuth();
  const { push } = useToast();
  const [params] = useSearchParams();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (!user || !dashboard) return <Spinner />;

  const { vip, wallet, stats } = dashboard;
  const referralLink = `${window.location.origin}/inscription?ref=${user.referralCode}`;
  const highlight = params.get('menu');

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      push('Lien de parrainage copié.', 'success');
      setTimeout(() => setCopied(false), 2200);
    } catch {
      push('Copie impossible — sélectionnez le lien manuellement.', 'error');
    }
  }

  return (
    <div className="stack">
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

      <Card title="Mon code de parrainage" icon={<ShieldCheck size={15} />}>
        <div className="referral-box">
          <div>
            <div className="referral-code">{user.referralCode}</div>
            <div className="muted small">Partagez ce lien pour agrandir votre équipe.</div>
          </div>
          <button type="button" className="btn btn-cyan btn-sm" onClick={() => void copyLink()}>
            <Copy size={14} /> {copied ? 'Copié' : 'Copier le lien'}
          </button>
        </div>
        <div className="link-pill">{referralLink}</div>
      </Card>

      <Card title="Mon compte" icon={<Settings size={15} />}>
        <div className="menu-list">
          {MENU.map((item) => (
            <Link
              key={item.label + item.to}
              to={item.to}
              className={`menu-item ${highlight === item.to ? 'menu-item-active' : ''}`}
            >
              <span className="menu-icon">{item.icon}</span>
              <span className="menu-main">
                <span className="menu-label">{item.label}</span>
                <span className="menu-hint">{item.hint}</span>
              </span>
              <span className="menu-arrow">›</span>
            </Link>
          ))}
          {user.role === 'admin' && (
            <Link to="/admin" className="menu-item">
              <span className="menu-icon">
                <ShieldCheck size={16} />
              </span>
              <span className="menu-main">
                <span className="menu-label">Espace administrateur</span>
                <span className="menu-hint">Gestion complète de la plateforme</span>
              </span>
              <span className="menu-arrow">›</span>
            </Link>
          )}
          <button type="button" className="menu-item menu-item-danger" onClick={() => void logout()}>
            <span className="menu-icon">
              <LogOut size={16} />
            </span>
            <span className="menu-main">
              <span className="menu-label">Déconnexion</span>
              <span className="menu-hint">Fermer la session en cours</span>
            </span>
            <span className="menu-arrow">›</span>
          </button>
        </div>
      </Card>

      <Notice tone="info">
        Vos données sont cloisonnées : chaque requête est filtrée par l'identifiant de session, aucun compte ne peut lire
        les informations d'un autre utilisateur.
      </Notice>
    </div>
  );
}
