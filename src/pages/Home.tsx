import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Bell,
  Cpu,
  Gauge,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { Badge, Card, Empty, Progress, Spinner, StatCard } from '../components/ui';
import MachineArt from '../components/MachineArt';
import { useAuth } from '../context/AuthContext';
import { fcfa, formatDate, initials, money, signedFcfa } from '../lib/format';

export default function Home() {
  const { user, dashboard, refresh } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (!user || !dashboard) return <Spinner />;

  const { wallet, vip, stats, notifications, activities, chart } = dashboard;
  const maxChart = Math.max(...chart.map((point) => point.amount), 1);

  return (
    <div className="stack">
      <section className="hero">
        <div className="hero-art" aria-hidden="true">
          <MachineArt variant="orbit" accent="#00D9F5" />
        </div>
        <div className="hero-top">
          <div className="avatar">{initials(user.fullName)}</div>
          <div style={{ minWidth: 0 }}>
            <div className="hero-name">Bonjour, {user.fullName.split(' ')[0]} 👋</div>
            <div className="hero-meta">
              <span>{user.publicId}</span>
              <Badge tone="vip">{vip.label}</Badge>
            </div>
          </div>
          <button type="button" className="btn btn-icon" style={{ marginLeft: 'auto' }} aria-label="Notifications" onClick={() => navigate('/notifications')}>
            <Bell size={17} />
          </button>
        </div>

      </section>

      <section className="balance-card" aria-label="Solde disponible">
        <div className="balance-aura" aria-hidden="true" />
        <div className="balance-head">
          <span className="balance-label">
            <Wallet size={13} /> Solde disponible
          </span>
          <span className="balance-status">
            <span className="balance-dot" /> FCFA
          </span>
        </div>

        <div className="balance-amount">
          <span className="balance-number">{money(wallet.balance)}</span>
          <span className="balance-currency">FCFA</span>
        </div>

        <div className="balance-today">
          Revenus du jour <b>{fcfa(wallet.todayEarnings)}</b>
        </div>

        <div className="balance-metrics">
          <div className="balance-metric">
            <span className="balance-metric-label">Machines actives</span>
            <span className="balance-metric-value">{stats.activeMachines}</span>
          </div>
          <div className="balance-metric">
            <span className="balance-metric-label">Machines au total</span>
            <span className="balance-metric-value">{stats.totalMachines}</span>
          </div>
        </div>

        <div className="balance-actions">
          <button type="button" className="btn btn-cyan" onClick={() => navigate('/portefeuille?action=deposit')}>
            <ArrowDownToLine size={16} /> Recharger
          </button>
          <button type="button" className="btn btn-orange" onClick={() => navigate('/portefeuille?action=withdraw')}>
            <ArrowUpFromLine size={16} /> Retrait
          </button>
          <button
            type="button"
            className="btn btn-ghost balance-wide"
            onClick={() => navigate('/machines')}
          >
            <Cpu size={16} /> Voir les machines
          </button>
        </div>
      </section>

      <div className="stat-grid">
        <StatCard label="Revenus du jour" value={fcfa(wallet.todayEarnings)} icon={<TrendingUp size={13} />} sub="Simulés · crédit quotidien" />
        <StatCard label="Revenus totaux" value={fcfa(wallet.totalEarnings)} icon={<Wallet size={13} />} sub="Depuis l'ouverture" />
        <StatCard label="Machines actives" value={String(stats.activeMachines)} icon={<Cpu size={13} />} sub={`${stats.totalMachines} au total`} />
        <StatCard label="Filleuls" value={String(stats.teamSize)} icon={<Users size={13} />} sub={`${stats.vipMembers} VIP`} />
      </div>

      <div className="grid-2">
        <Card title="Revenus des 7 derniers jours" icon={<Gauge size={15} />} hint="Crédits simulés enregistrés côté serveur">
          <div className="chart">
            {chart.map((point) => (
              <div key={point.key} className="chart-bar" title={`${point.label} : ${fcfa(point.amount)}`}>
                <div className="chart-fill" style={{ height: `${Math.max(4, (point.amount / maxChart) * 100)}%` }} />
                <span className="chart-label">{point.label}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card
          title="Notifications"
          icon={<Bell size={15} />}
          action={
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('/notifications')}>
              Tout voir
            </button>
          }
        >
          {notifications.length === 0 ? (
            <Empty icon={<Bell size={20} />} title="Aucune notification" text="Vos alertes apparaîtront ici." />
          ) : (
            <div className="list">
              {notifications.slice(0, 4).map((notification) => (
                <div key={notification.id} className="list-row">
                  <div className="list-icon">
                    <Sparkles size={16} />
                  </div>
                  <div className="list-main">
                    <div className="list-title">{notification.title}</div>
                    <div className="list-sub">{notification.body}</div>
                  </div>
                  {!notification.read && <Badge tone="cyan">Nouveau</Badge>}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card
        title="Activités récentes"
        icon={<TrendingUp size={15} />}
        action={
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('/activites')}>
            Historique
          </button>
        }
      >
        {activities.length === 0 ? (
          <Empty icon={<Cpu size={20} />} title="Aucune activité" text="Achetez une machine pour démarrer la simulation." />
        ) : (
          <div className="list">
            {activities.map((activity) => (
              <div key={activity.id} className="list-row">
                <div className="list-icon">
                  <TrendingUp size={15} />
                </div>
                <div className="list-main">
                  <div className="list-title">{activity.title}</div>
                  <div className="list-sub">
                    {formatDate(activity.createdAt)} · {activity.description}
                  </div>
                </div>
                <div className={`list-amount ${activity.amount >= 0 ? 'amount-pos' : 'amount-neg'}`}>
                  {signedFcfa(activity.amount)}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Progression VIP" icon={<Sparkles size={15} />}>
        <div className="row-between" style={{ marginBottom: 8 }}>
          <span style={{ fontWeight: 600 }}>{vip.label}</span>
          <span className="muted small">
            {vip.nextLabel ? `Prochain : ${vip.nextLabel}` : 'Niveau maximum atteint'}
          </span>
        </div>
        <Progress value={vip.progress} />
        <div className="row-between" style={{ marginTop: 8 }}>
          <span className="muted small">Investissement cumulé : {fcfa(user.totalInvested)}</span>
          <span className="muted small">
            {vip.nextMin ? `Reste ${money(vip.remaining)} FCFA` : `${vip.progress}%`}
          </span>
        </div>
      </Card>
    </div>
  );
}
