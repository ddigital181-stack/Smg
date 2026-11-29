import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import AppShell from './components/AppShell';
import { Spinner } from './components/ui';
import { useAuth } from './context/AuthContext';
import Landing from './pages/Landing';
import { Login, Register } from './pages/Auth';
import Home from './pages/Home';
import Machines from './pages/Machines';
import ActivityPage from './pages/Activity';
import WalletPage from './pages/Wallet';
import Me from './pages/Me';
import TeamPage from './pages/Team';
import { TeamLevelPage } from './pages/Team';
import Admin from './pages/Admin';
import {
  BonusPage,
  FundsPage,
  JoinGroupPage,
  MyMachinesPage,
  NotFound,
  NotificationsPage,
  PayoutAccountPage,
  PersonalInfoPage,
  SettingsPage,
  SupportPage,
} from './pages/Account';

function Protected({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="auth-wrap">
        <Spinner label="Ouverture de la session…" />
      </div>
    );
  }
  if (!user) return <Navigate to="/connexion" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/bienvenue" element={<Landing />} />
      <Route path="/connexion" element={<Login />} />
      <Route path="/inscription" element={<Register />} />

      <Route
        element={
          <Protected>
            <AppShell />
          </Protected>
        }
      >
        <Route path="/" element={<Home />} />
        <Route path="/machines" element={<Machines />} />
        <Route path="/activites" element={<ActivityPage />} />
        <Route path="/portefeuille" element={<WalletPage />} />
        <Route path="/moi" element={<Me />} />
        <Route path="/equipe" element={<TeamPage />} />
        <Route path="/equipe/niveau/:level" element={<TeamLevelPage />} />
        <Route path="/mes-machines" element={<MyMachinesPage />} />
        <Route path="/compte-portefeuille" element={<PayoutAccountPage />} />
        <Route path="/informations" element={<PersonalInfoPage />} />
        <Route path="/parametres" element={<SettingsPage />} />
        <Route path="/bonus" element={<BonusPage />} />
        <Route path="/transactions" element={<FundsPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/support" element={<SupportPage />} />
        <Route path="/groupe" element={<JoinGroupPage />} />
        <Route path="/admin" element={<Admin />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
