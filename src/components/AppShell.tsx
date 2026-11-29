import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowLeftRight,
  Bell,
  Cpu,
  Home,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Users,
  UserRound,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const MAIN_NAV = [
  { to: '/', label: 'Accueil', icon: Home },
  { to: '/machines', label: 'Machine', icon: Cpu },
  { to: '/activites', label: 'Activités', icon: Activity },
  { to: '/portefeuille', label: 'Portefeuille', icon: Wallet },
  { to: '/moi', label: 'Moi', icon: UserRound },
];

const SECONDARY_NAV = [
  { to: '/equipe', label: 'Équipe', icon: Users },
  { to: '/transactions', label: 'Fonds & transactions', icon: ArrowLeftRight },
  { to: '/notifications', label: 'Notifications', icon: Bell },
];

const TITLES: Record<string, string> = {
  '/': 'Accueil',
  '/machines': 'Machine',
  '/activites': 'Activités',
  '/portefeuille': 'Portefeuille',
  '/moi': 'Moi',
  '/equipe': 'Équipe & parrainage',
  '/transactions': 'Fonds & transactions',
  '/notifications': 'Notifications',
  '/mes-machines': 'Mes machines',
  '/compte-portefeuille': 'Compte portefeuille',
  '/informations': 'Informations personnelles',
  '/parametres': 'Paramètres',
  '/bonus': 'Bonus chance',
  '/support': 'Service client',
  '/groupe': 'Rejoindre le groupe',
  '/admin': 'Administration',
};

export default function AppShell() {
  const { user, dashboard, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const unread = dashboard?.stats.unreadNotifications || 0;
  const title = TITLES[location.pathname] || 'SMG';

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">S</div>
          <div>
            <div className="brand-name">SMG</div>
            <div className="brand-sub">Plateforme VIP</div>
          </div>
        </div>

        <nav className="nav" aria-label="Navigation principale">
          {MAIN_NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <item.icon size={18} />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="section-title" style={{ fontSize: 11, color: '#8FA8C5', padding: '6px 10px 0', letterSpacing: '0.1em' }}>
          ESPACE MEMBRE
        </div>
        <nav className="nav" aria-label="Navigation secondaire">
          {SECONDARY_NAV.map((item) => (
            <NavLink key={item.to} to={item.to} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <item.icon size={18} />
              {item.label}
              {item.to === '/notifications' && unread > 0 && <span className="badge badge-cyan" style={{ marginLeft: 'auto' }}>{unread}</span>}
            </NavLink>
          ))}
          {user?.role === 'admin' && (
            <NavLink to="/admin" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <ShieldCheck size={18} />
              Administration
            </NavLink>
          )}
        </nav>

        <div className="sidebar-foot">
          <div className="row" style={{ gap: 8 }}>
            <div className="avatar avatar-sm">{user?.fullName?.slice(0, 1).toUpperCase() || 'U'}</div>
            <div style={{ minWidth: 0 }}>
              <div style={{ color: '#fff', fontWeight: 600, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.fullName}
              </div>
              <div style={{ fontSize: 11 }}>{user?.publicId}</div>
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-sm btn-block" onClick={() => void logout()}>
            <LogOut size={14} /> Déconnexion
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="row" style={{ gap: 10 }}>
            <div className="brand-mark mobile-only" style={{ width: 34, height: 34, fontSize: 14, borderRadius: 10 }}>
              S
            </div>
            <div className="topbar-title">{title}</div>
          </div>
          <div className="topbar-actions">
            <button type="button" className="btn btn-icon" aria-label="Notifications" onClick={() => navigate('/notifications')}>
              <Bell size={17} />
              {unread > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: -4,
                    right: -4,
                    minWidth: 17,
                    height: 17,
                    borderRadius: 999,
                    background: '#FF9B16',
                    color: '#241000',
                    fontSize: 10,
                    fontWeight: 700,
                    display: 'grid',
                    placeItems: 'center',
                    padding: '0 4px',
                  }}
                >
                  {unread}
                </span>
              )}
            </button>
            <button type="button" className="btn btn-icon" aria-label="Mon profil" onClick={() => navigate('/moi')}>
              <UserRound size={17} />
            </button>
            {user?.role === 'admin' && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('/admin')}>
                <LayoutDashboard size={14} /> Admin
              </button>
            )}
          </div>
        </header>

        <main className="content fade-in">
          <Outlet />
        </main>
      </div>

      <nav className="bottom-nav" aria-label="Navigation mobile">
        {MAIN_NAV.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
            <item.icon size={21} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
