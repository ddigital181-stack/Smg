import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  BarChart3,
  Bell,
  Check,
  Coins,
  Copy,
  Cpu,
  CreditCard,
  KeyRound,
  Landmark,
  Pencil,
  Percent,
  PlugZap,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
  TrendingUp,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { Badge, Button, Card, Empty, Field, Input, Notice, Select, Spinner } from '../components/ui';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { api, errorMessage } from '../lib/api';
import { METHOD_LABELS, STATUS_LABELS, TRANSACTION_LABELS, fcfa, formatDate, signedFcfa } from '../lib/format';

type Stats = {
  users: number;
  activeUsers: number;
  blockedUsers: number;
  balanceTotal: number;
  deposited: number;
  withdrawn: number;
  earnings: number;
  machinesSold: number;
  activeMachines: number;
  pendingDeposits: number;
  pendingWithdrawals: number;
  transactions: number;
  turnover: number;
  admins: number;
  investors: number;
};

type AdminUser = {
  id: number;
  publicId: string;
  fullName: string;
  phone: string;
  email: string | null;
  role: 'user' | 'admin';
  vipLevel: number;
  isBlocked: boolean;
  totalInvested: number;
  teamSize: number;
  balance: number;
  totalDeposited: number;
  totalWithdrawn: number;
  totalEarnings: number;
  createdAt: string;
};

type AdminMachine = {
  id: number;
  code: string;
  name: string;
  tier: number;
  price: number;
  dailyIncome: number;
  cycleDays: number;
  totalReturn: number;
  isActive: boolean;
  sold: number;
};

type AdminDeposit = {
  id: number;
  userName: string;
  publicId: string;
  amount: number;
  method: string;
  phone: string;
  status: string;
  reference: string;
  note: string | null;
  createdAt: string;
};

type AdminWithdrawal = {
  id: number;
  userName: string;
  publicId: string;
  userPhone: string;
  amount: number;
  holderName: string;
  method: string;
  accountNumber: string;
  phone: string;
  status: string;
  reference: string;
  note: string | null;
  createdAt: string;
};

type AdminTx = {
  id: number;
  userName: string;
  publicId: string;
  type: string;
  amount: number;
  status: string;
  reference: string;
  description: string;
  simulated: boolean;
  createdAt: string;
};

type AdminReferral = {
  level: number;
  rate: number;
  referrer: string;
  referrerPublicId: string;
  referee: string;
  refereePublicId: string;
  createdAt: string;
};

type AdminNotification = {
  id: number;
  title: string;
  body: string;
  kind: string;
  target: string;
  createdAt: string;
};

type AdminInvestor = {
  id: number;
  publicId: string;
  fullName: string;
  phone: string;
  role: 'user' | 'admin';
  vipLevel: number;
  totalInvested: number;
  machines: number;
};

type PlatformSettings = {
  vipTiers: { level: number; label: string; min: number }[];
  teamLevels: { level: number; label: string; rate: number }[];
  investorsPromotedAt: string | null;
  machines: number;
};

type UserDetail = {
  user: AdminUser;
  machines: { id: number; code: string; name: string; status: string; earned: number; pricePaid: number; expiresAt: string }[];
  transactions: AdminTx[];
  deposits: AdminDeposit[];
  withdrawals: AdminWithdrawal[];
  payoutAccount: { holderName: string; method: string; walletNumber: string; phone: string } | null;
};

type Tab =
  | 'overview'
  | 'payments'
  | 'users'
  | 'machines'
  | 'deposits'
  | 'withdrawals'
  | 'transactions'
  | 'referrals'
  | 'settings'
  | 'notifications';

const TABS: { id: Tab; label: string; icon: typeof Users }[] = [
  { id: 'overview', label: 'Vue d’ensemble', icon: BarChart3 },
  { id: 'users', label: 'Comptes', icon: Users },
  { id: 'machines', label: 'Machines & prix', icon: Cpu },
  { id: 'deposits', label: 'Recharges', icon: Landmark },
  { id: 'withdrawals', label: 'Retraits', icon: Coins },
  { id: 'transactions', label: 'Transactions', icon: Coins },
  { id: 'referrals', label: 'Parrainage', icon: TrendingUp },
  { id: 'payments', label: 'Paiements AlphaPay', icon: CreditCard },
  { id: 'settings', label: 'VIP & commissions', icon: Settings2 },
  { id: 'notifications', label: 'Notifications', icon: Bell },
];

function StatTile({ label, value, tone }: { label: string; value: string; tone?: 'cyan' | 'orange' }) {
  return (
    <div className="stat-card">
      <span className="stat-label">{label}</span>
      <strong className={`stat-value ${tone === 'cyan' ? 'amount-pos' : ''}`.trim()} style={tone === 'orange' ? { color: '#FF9B16' } : undefined}>
        {value}
      </strong>
    </div>
  );
}

export default function Admin() {
  const { user } = useAuth();
  const { push } = useToast();
  const [tab, setTab] = useState<Tab>('overview');
  const [error, setError] = useState('');

  const [stats, setStats] = useState<Stats | null>(null);
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [search, setSearch] = useState('');
  const [machines, setMachines] = useState<AdminMachine[] | null>(null);
  const [deposits, setDeposits] = useState<AdminDeposit[] | null>(null);
  const [withdrawals, setWithdrawals] = useState<AdminWithdrawal[] | null>(null);
  const [txs, setTxs] = useState<AdminTx[] | null>(null);
  const [referrals, setReferrals] = useState<AdminReferral[] | null>(null);
  const [notifs, setNotifs] = useState<AdminNotification[] | null>(null);
  const [investors, setInvestors] = useState<{ promotedAt: string | null; items: AdminInvestor[] } | null>(null);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings | null>(null);
  const [detail, setDetail] = useState<UserDetail | null>(null);
  const [txFilter, setTxFilter] = useState('all');
  const [txSearch, setTxSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('pending');
  const [editing, setEditing] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    try {
      setStats(await api.get<Stats>('/api/admin/stats'));
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  const loadUsers = useCallback(async (query: string) => {
    try {
      const data = await api.get<{ items: AdminUser[] }>(`/api/admin/users?search=${encodeURIComponent(query)}`);
      setUsers(data.items);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  const loadInvestors = useCallback(async () => {
    try {
      setInvestors(await api.get<{ promotedAt: string | null; items: AdminInvestor[] }>('/api/admin/investors'));
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      setPlatformSettings(await api.get<PlatformSettings>('/api/admin/settings'));
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  const loadMachines = useCallback(async () => {
    try {
      const data = await api.get<{ items: AdminMachine[] }>('/api/admin/machines');
      setMachines(data.items);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  const loadDeposits = useCallback(async (status: string) => {
    try {
      setDeposits(null);
      const data = await api.get<{ items: AdminDeposit[] }>(`/api/admin/deposits?status=${status}`);
      setDeposits(data.items);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  const loadWithdrawals = useCallback(async (status: string) => {
    try {
      setWithdrawals(null);
      const data = await api.get<{ items: AdminWithdrawal[] }>(`/api/admin/withdrawals?status=${status}`);
      setWithdrawals(data.items);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  const loadTxs = useCallback(async (type: string, query: string) => {
    try {
      setTxs(null);
      const data = await api.get<{ items: AdminTx[] }>(
        `/api/admin/transactions?type=${type}&search=${encodeURIComponent(query)}`,
      );
      setTxs(data.items);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    if (user?.role !== 'admin') return;
    if (tab === 'overview') void loadStats();
    if (tab === 'users') {
      void loadUsers(search);
      void loadInvestors();
    }
    if (tab === 'machines' && machines === null) void loadMachines();
    if (tab === 'deposits') void loadDeposits(statusFilter);
    if (tab === 'withdrawals') void loadWithdrawals(statusFilter);
    if (tab === 'transactions') void loadTxs(txFilter, txSearch);
    if (tab === 'settings') void loadSettings();
    if (tab === 'referrals' && referrals === null) {
      api
        .get<{ items: AdminReferral[] }>('/api/admin/referrals')
        .then((data) => setReferrals(data.items))
        .catch((err) => setError(errorMessage(err)));
    }
    if (tab === 'notifications' && notifs === null) {
      api
        .get<{ items: AdminNotification[] }>('/api/admin/notifications')
        .then((data) => setNotifs(data.items))
        .catch((err) => setError(errorMessage(err)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, user?.role, statusFilter]);

  if (user?.role !== 'admin') {
    return (
      <div className="stack">
        <Notice tone="warning">Accès réservé aux administrateurs autorisés.</Notice>
      </div>
    );
  }

  async function patchUser(id: number, body: Record<string, unknown>) {
    setBusy(`user-${id}`);
    setError('');
    try {
      await api.patch(`/api/admin/users/${id}`, body);
      push('Compte utilisateur mis à jour.', 'success');
      await loadUsers(search);
      await loadInvestors();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function review(kind: 'deposits' | 'withdrawals', id: number, action: 'approve' | 'reject') {
    setBusy(`${kind}-${id}`);
    setError('');
    try {
      await api.post(`/api/admin/${kind}/${id}/review`, { action });
      push(action === 'approve' ? 'Demande validée.' : 'Demande refusée.', 'success');
      if (kind === 'deposits') await loadDeposits(statusFilter);
      else await loadWithdrawals(statusFilter);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function promoteInvestors() {
    setBusy('promote');
    setError('');
    try {
      const result = await api.post<{ count: number }>('/api/admin/investors/promote', {});
      push(
        result.count > 0
          ? `${result.count} compte(s) investisseur(s) nommé(s) administrateur.`
          : 'Aucun compte investisseur à promouvoir.',
        'success',
      );
      await Promise.all([loadUsers(search), loadInvestors(), loadStats()]);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function openDetail(id: number) {
    setBusy(`detail-${id}`);
    setError('');
    try {
      setDetail(await api.get<UserDetail>(`/api/admin/users/${id}`));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="page-title">Espace administrateur</h1>
          <p className="page-sub">Comptes, machines, VIP, commissions, flux financiers et communications.</p>
        </div>
        <Badge tone="cyan">
          <ShieldCheck size={12} /> Admin
        </Badge>
      </div>

      {error && <Notice>{error}</Notice>}

      <div className="filters" style={{ overflowX: 'auto' }}>
        {TABS.map((item) => {
          const Icon = item.icon;
          return (
            <Button
              key={item.id}
              size="sm"
              variant={tab === item.id ? 'cyan' : 'ghost'}
              icon={<Icon size={14} />}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </Button>
          );
        })}
      </div>

      {tab === 'overview' && (
        <>
          {stats === null ? (
            <Spinner />
          ) : (
            <div className="stat-grid">
              <StatTile label="Utilisateurs" value={String(stats.users)} />
              <StatTile label="Administrateurs" value={String(stats.admins)} tone="cyan" />
              <StatTile label="Comptes investisseurs" value={String(stats.investors)} tone="cyan" />
              <StatTile label="Comptes actifs" value={String(stats.activeUsers)} />
              <StatTile label="Comptes bloqués" value={String(stats.blockedUsers)} tone="orange" />
              <StatTile label="Solde total" value={fcfa(stats.balanceTotal)} />
              <StatTile label="Total rechargé" value={fcfa(stats.deposited)} />
              <StatTile label="Total retiré" value={fcfa(stats.withdrawn)} />
              <StatTile label="Revenus distribués" value={fcfa(stats.earnings)} tone="cyan" />
              <StatTile label="Machines vendues" value={String(stats.machinesSold)} />
              <StatTile label="Machines actives" value={String(stats.activeMachines)} />
              <StatTile label="Chiffre d'affaires" value={fcfa(stats.turnover)} />
              <StatTile label="Recharges en attente" value={String(stats.pendingDeposits)} tone="orange" />
              <StatTile label="Retraits en attente" value={String(stats.pendingWithdrawals)} tone="orange" />
              <StatTile label="Transactions" value={String(stats.transactions)} />
            </div>
          )}
          <Card title="Actions rapides" icon={<ShieldCheck size={15} />}>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <Button size="sm" variant="cyan" icon={<UserCog size={14} />} onClick={() => setTab('users')}>
                Gérer les comptes
              </Button>
              <Button size="sm" variant="ghost" icon={<Cpu size={14} />} onClick={() => setTab('machines')}>
                Prix des machines
              </Button>
              <Button size="sm" variant="ghost" icon={<Settings2 size={14} />} onClick={() => setTab('settings')}>
                Paliers VIP & commissions
              </Button>
              <Button size="sm" variant="ghost" icon={<Bell size={14} />} onClick={() => setTab('notifications')}>
                Envoyer une annonce
              </Button>
            </div>
          </Card>
          <Notice tone="info">
            Toutes les opérations financières de la plateforme sont simulées. Les décisions administratives sont journalisées.
          </Notice>
        </>
      )}

      {tab === 'users' && (
        <>
          <Card title="Comptes investisseurs" icon={<TrendingUp size={15} />}>
            <p className="page-sub" style={{ marginTop: 0 }}>
              Les comptes ayant déjà investi (machine achetée) reçoivent automatiquement les droits d’administration.
              {investors?.promotedAt ? ` Dernière promotion : ${formatDate(investors.promotedAt)}.` : ''}
            </p>
            <div className="row" style={{ flexWrap: 'wrap', marginBottom: 12 }}>
              <Button size="sm" variant="cyan" icon={<UserCog size={14} />} loading={busy === 'promote'} onClick={() => void promoteInvestors()}>
                Nommer admin les investisseurs
              </Button>
              <Badge tone="muted">{investors?.items.length ?? 0} compte(s) investisseur(s)</Badge>
            </div>
            {investors === null ? (
              <Spinner />
            ) : investors.items.length === 0 ? (
              <Empty icon={<TrendingUp size={20} />} title="Aucun investisseur" text="Aucune machine achetée pour le moment." />
            ) : (
              <div className="list">
                {investors.items.map((row) => (
                  <div key={row.id} className="list-row">
                    <div className="list-main">
                      <div className="list-title">
                        {row.fullName}{' '}
                        <Badge tone={row.role === 'admin' ? 'cyan' : 'muted'}>{row.role === 'admin' ? 'Admin' : 'Utilisateur'}</Badge>
                      </div>
                      <div className="list-sub">
                        {row.publicId} · {row.phone} · VIP {row.vipLevel} · {row.machines} machine(s)
                      </div>
                      <div className="list-sub">Investi {fcfa(row.totalInvested)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {detail && <UserDetailCard detail={detail} onClose={() => setDetail(null)} />}

          <Card title="Comptes utilisateurs" icon={<Users size={15} />}>
            <form
              className="filters"
              onSubmit={(event) => {
                event.preventDefault();
                void loadUsers(search);
              }}
            >
              <Field label="Rechercher">
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nom, téléphone, identifiant" />
              </Field>
              <Button type="submit" variant="cyan" size="sm" icon={<Search size={14} />}>
                Rechercher
              </Button>
            </form>
            {users === null ? (
              <Spinner />
            ) : users.length === 0 ? (
              <Empty icon={<Users size={20} />} title="Aucun compte" />
            ) : (
              <div className="list">
                {users.map((row) => (
                  <div key={row.id} className="list-row">
                    <div className="list-main">
                      <div className="list-title">
                        {row.fullName}{' '}
                        <Badge tone={row.isBlocked ? 'orange' : row.role === 'admin' ? 'cyan' : 'muted'}>
                          {row.isBlocked ? 'Bloqué' : row.role === 'admin' ? 'Admin' : 'Utilisateur'}
                        </Badge>
                      </div>
                      <div className="list-sub">
                        {row.publicId} · {row.phone} · VIP {row.vipLevel} · {row.teamSize} membres
                      </div>
                      <div className="list-sub">
                        Solde {fcfa(row.balance)} · Investi {fcfa(row.totalInvested)} · Revenus {fcfa(row.totalEarnings)}
                      </div>
                      <div className="list-sub">Inscrit le {formatDate(row.createdAt, false)}</div>
                      <div className="row" style={{ marginTop: 8, flexWrap: 'wrap' }}>
                        <Button size="sm" variant="ghost" loading={busy === `detail-${row.id}`} onClick={() => void openDetail(row.id)}>
                          Détails
                        </Button>
                        <Button
                          size="sm"
                          variant={row.isBlocked ? 'ghost' : 'danger'}
                          loading={busy === `user-${row.id}`}
                          onClick={() => void patchUser(row.id, { isBlocked: !row.isBlocked })}
                        >
                          {row.isBlocked ? 'Débloquer' : 'Bloquer'}
                        </Button>
                        <Select
                          value={row.role}
                          onChange={(e) => void patchUser(row.id, { role: e.target.value })}
                          style={{ maxWidth: 140 }}
                        >
                          <option value="user">Utilisateur</option>
                          <option value="admin">Admin</option>
                        </Select>
                        <Select
                          value={String(row.vipLevel)}
                          onChange={(e) => void patchUser(row.id, { vipLevel: Number(e.target.value) })}
                          style={{ maxWidth: 120 }}
                        >
                          {[0, 1, 2, 3, 4, 5].map((level) => (
                            <option key={level} value={level}>
                              VIP {level}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}

      {tab === 'machines' && (
        <>
          <Card title="Catalogue" icon={<Cpu size={15} />}>
            {machines === null ? (
              <Spinner />
            ) : (
              <div className="list">
                {machines.map((row) => (
                  <div key={row.id} className="list-row">
                    <div className="list-main">
                      <div className="list-title">
                        {row.code} · {row.name}{' '}
                        <Badge tone={row.isActive ? 'cyan' : 'muted'}>{row.isActive ? 'En vente' : 'Désactivée'}</Badge>
                      </div>
                      <div className="list-sub">
                        {fcfa(row.price)} · {fcfa(row.dailyIncome)}/jour · {row.cycleDays} j · retour {fcfa(row.totalReturn)}
                      </div>
                      <div className="list-sub">{row.sold} exemplaire(s) vendu(s)</div>
                      {editing === row.id ? (
                        <MachineEditor
                          machine={row}
                          onCancel={() => setEditing(null)}
                          onError={setError}
                          onSaved={async () => {
                            push('Machine mise à jour.', 'success');
                            setEditing(null);
                            await loadMachines();
                          }}
                        />
                      ) : (
                        <div className="row" style={{ marginTop: 8, flexWrap: 'wrap' }}>
                          <Button size="sm" variant="ghost" icon={<Pencil size={14} />} onClick={() => setEditing(row.id)}>
                            Modifier
                          </Button>
                          <Button
                            size="sm"
                            variant={row.isActive ? 'ghost' : 'cyan'}
                            onClick={async () => {
                              await api
                                .patch(`/api/admin/machines/${row.id}`, { isActive: !row.isActive })
                                .catch((err) => setError(errorMessage(err)));
                              await loadMachines();
                            }}
                          >
                            {row.isActive ? 'Désactiver' : 'Activer'}
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <MachineForm
            onCreated={async () => {
              await loadMachines();
            }}
            onError={setError}
          />
        </>
      )}

      {tab === 'deposits' && (
        <Card
          title="Demandes de recharge"
          icon={<Landmark size={15} />}
          action={
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ maxWidth: 170 }}>
              <option value="pending">En attente</option>
              <option value="approved">Validées</option>
              <option value="rejected">Refusées</option>
              <option value="all">Toutes</option>
            </Select>
          }
        >
          {deposits === null ? (
            <Spinner />
          ) : deposits.length === 0 ? (
            <Empty icon={<Landmark size={20} />} title="Aucune recharge" text="Aucune demande pour ce filtre." />
          ) : (
            <div className="list">
              {deposits.map((row) => (
                <div key={row.id} className="list-row">
                  <div className="list-main">
                    <div className="list-title">
                      {fcfa(row.amount)} · {row.userName}{' '}
                      <Badge tone={row.status === 'pending' ? 'orange' : row.status === 'approved' ? 'cyan' : 'muted'}>
                        {STATUS_LABELS[row.status] || row.status}
                      </Badge>
                    </div>
                    <div className="list-sub">
                      {row.publicId} · {METHOD_LABELS[row.method] || row.method} · {row.phone}
                    </div>
                    <div className="list-sub">
                      {row.reference} · {formatDate(row.createdAt)}
                    </div>
                    {row.status === 'pending' && (
                      <div className="row" style={{ marginTop: 8 }}>
                        <Button
                          size="sm"
                          variant="cyan"
                          icon={<Check size={14} />}
                          loading={busy === `deposits-${row.id}`}
                          onClick={() => void review('deposits', row.id, 'approve')}
                        >
                          Valider
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          icon={<X size={14} />}
                          loading={busy === `deposits-${row.id}`}
                          onClick={() => void review('deposits', row.id, 'reject')}
                        >
                          Refuser
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === 'withdrawals' && (
        <Card
          title="Demandes de retrait"
          icon={<Coins size={15} />}
          action={
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ maxWidth: 170 }}>
              <option value="pending">En attente</option>
              <option value="paid">Payées</option>
              <option value="rejected">Refusées</option>
              <option value="all">Toutes</option>
            </Select>
          }
        >
          {withdrawals === null ? (
            <Spinner />
          ) : withdrawals.length === 0 ? (
            <Empty icon={<Coins size={20} />} title="Aucun retrait" text="Aucune demande pour ce filtre." />
          ) : (
            <div className="list">
              {withdrawals.map((row) => (
                <div key={row.id} className="list-row">
                  <div className="list-main">
                    <div className="list-title">
                      {fcfa(row.amount)} · {row.userName}{' '}
                      <Badge tone={row.status === 'pending' ? 'orange' : row.status === 'paid' ? 'cyan' : 'muted'}>
                        {STATUS_LABELS[row.status] || row.status}
                      </Badge>
                    </div>
                    <div className="list-sub">
                      {row.holderName} · {METHOD_LABELS[row.method] || row.method} · {row.accountNumber}
                    </div>
                    <div className="list-sub">
                      {row.publicId} · {formatDate(row.createdAt)}
                    </div>
                    {row.status === 'pending' && (
                      <div className="row" style={{ marginTop: 8 }}>
                        <Button
                          size="sm"
                          variant="cyan"
                          icon={<Check size={14} />}
                          loading={busy === `withdrawals-${row.id}`}
                          onClick={() => void review('withdrawals', row.id, 'approve')}
                        >
                          Marquer payé
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          icon={<X size={14} />}
                          loading={busy === `withdrawals-${row.id}`}
                          onClick={() => void review('withdrawals', row.id, 'reject')}
                        >
                          Refuser
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === 'transactions' && (
        <Card title="Toutes les transactions" icon={<Coins size={15} />}>
          <form
            className="filters"
            onSubmit={(event) => {
              event.preventDefault();
              void loadTxs(txFilter, txSearch);
            }}
          >
            <Field label="Type">
              <Select value={txFilter} onChange={(e) => setTxFilter(e.target.value)}>
                <option value="all">Tous</option>
                {Object.entries(TRANSACTION_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Recherche">
              <Input value={txSearch} onChange={(e) => setTxSearch(e.target.value)} placeholder="Référence, nom, identifiant" />
            </Field>
            <Button type="submit" variant="cyan" size="sm" icon={<Search size={14} />}>
              Filtrer
            </Button>
          </form>
          {txs === null ? (
            <Spinner />
          ) : txs.length === 0 ? (
            <Empty icon={<Coins size={20} />} title="Aucune transaction" />
          ) : (
            <div className="list">
              {txs.map((row) => (
                <div key={row.id} className="list-row">
                  <div className="list-main">
                    <div className="list-title">
                      {TRANSACTION_LABELS[row.type] || row.type}{' '}
                      <Badge tone={row.simulated ? 'orange' : 'cyan'}>
                        {row.simulated ? 'Simulé' : STATUS_LABELS[row.status] || row.status}
                      </Badge>
                    </div>
                    <div className="list-sub">
                      {row.userName} ({row.publicId}) · {row.reference}
                    </div>
                    <div className="list-sub">
                      {row.description} · {formatDate(row.createdAt)}
                    </div>
                  </div>
                  <div className={`list-amount ${row.amount >= 0 ? 'amount-pos' : ''}`.trim()}>{signedFcfa(row.amount)}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === 'referrals' && (
        <Card title="Relations de parrainage" icon={<Users size={15} />}>
          {referrals === null ? (
            <Spinner />
          ) : referrals.length === 0 ? (
            <Empty icon={<Users size={20} />} title="Aucun parrainage" />
          ) : (
            <div className="list">
              {referrals.map((row, index) => (
                <div key={`${row.refereePublicId}-${index}`} className="list-row">
                  <div className="list-main">
                    <div className="list-title">
                      {row.referrer} → {row.referee} <Badge tone="cyan">Niveau {row.level}</Badge>
                    </div>
                    <div className="list-sub">
                      {row.referrerPublicId} / {row.refereePublicId} · commission {row.rate}% · {formatDate(row.createdAt, false)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === 'payments' && <PaymentSettingsTab onError={setError} />}

      {tab === 'settings' && (
        <>
          {platformSettings === null ? (
            <Spinner />
          ) : (
            <SettingsForm
              data={platformSettings}
              onSaved={setPlatformSettings}
              onError={setError}
            />
          )}
          <Notice tone="info">
            Les paliers VIP recalculent immédiatement le niveau de chaque compte à partir de son investissement total.
            Les commissions de parrainage s’appliquent aux prochains achats de machines.
          </Notice>
        </>
      )}

      {tab === 'notifications' && (
        <>
          <NotificationForm
            onSent={async () => {
              const data = await api.get<{ items: AdminNotification[] }>('/api/admin/notifications');
              setNotifs(data.items);
            }}
            onError={setError}
          />
          <Card title="Historique des notifications" icon={<Bell size={15} />}>
            {notifs === null ? (
              <Spinner />
            ) : notifs.length === 0 ? (
              <Empty icon={<Bell size={20} />} title="Aucune notification" />
            ) : (
              <div className="list">
                {notifs.map((row) => (
                  <div key={row.id} className="list-row">
                    <div className="list-main">
                      <div className="list-title">{row.title}</div>
                      <div className="list-sub">{row.body}</div>
                      <div className="list-sub">
                        {row.target} · {formatDate(row.createdAt)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

function UserDetailCard({ detail, onClose }: { detail: UserDetail; onClose: () => void }) {
  const account = detail.user;
  return (
    <Card
      title={`Fiche ${account.fullName}`}
      icon={<UserCog size={15} />}
      action={
        <Button size="sm" variant="ghost" icon={<X size={14} />} onClick={onClose}>
          Fermer
        </Button>
      }
    >
      <div className="stat-grid">
        <StatTile label="Identifiant" value={account.publicId} />
        <StatTile label="Rôle" value={account.role === 'admin' ? 'Administrateur' : 'Utilisateur'} />
        <StatTile label="Solde" value={fcfa(account.balance)} tone="cyan" />
        <StatTile label="Investi" value={fcfa(account.totalInvested)} />
        <StatTile label="Rechargé" value={fcfa(account.totalDeposited)} />
        <StatTile label="Retiré" value={fcfa(account.totalWithdrawn)} />
        <StatTile label="Revenus" value={fcfa(account.totalEarnings)} tone="cyan" />
        <StatTile label="Équipe" value={`${account.teamSize} membres`} />
      </div>

      {detail.payoutAccount && (
        <Notice tone="info">
          Retrait : {detail.payoutAccount.holderName} · {METHOD_LABELS[detail.payoutAccount.method] || detail.payoutAccount.method} ·{' '}
          {detail.payoutAccount.walletNumber} · {detail.payoutAccount.phone}
        </Notice>
      )}

      <div className="list">
        <div className="list-row">
          <div className="list-main">
            <div className="list-title">Machines ({detail.machines.length})</div>
            {detail.machines.length === 0 ? (
              <div className="list-sub">Aucune machine achetée.</div>
            ) : (
              detail.machines.map((machine) => (
                <div key={machine.id} className="list-sub">
                  {machine.code} · {machine.name} · {machine.status} · gagné {fcfa(machine.earned)} / payé {fcfa(machine.pricePaid)}
                </div>
              ))
            )}
          </div>
        </div>
        <div className="list-row">
          <div className="list-main">
            <div className="list-title">Dernières transactions ({detail.transactions.length})</div>
            {detail.transactions.length === 0 ? (
              <div className="list-sub">Aucune transaction.</div>
            ) : (
              detail.transactions.slice(0, 8).map((tx) => (
                <div key={tx.id} className="list-sub">
                  {TRANSACTION_LABELS[tx.type] || tx.type} · {signedFcfa(tx.amount)} · {formatDate(tx.createdAt, false)}
                </div>
              ))
            )}
          </div>
        </div>
        <div className="list-row">
          <div className="list-main">
            <div className="list-title">Recharges ({detail.deposits.length}) / Retraits ({detail.withdrawals.length})</div>
            {detail.deposits.slice(0, 4).map((deposit) => (
              <div key={`d-${deposit.id}`} className="list-sub">
                Recharge {fcfa(deposit.amount)} · {STATUS_LABELS[deposit.status] || deposit.status} · {formatDate(deposit.createdAt, false)}
              </div>
            ))}
            {detail.withdrawals.slice(0, 4).map((withdrawal) => (
              <div key={`w-${withdrawal.id}`} className="list-sub">
                Retrait {fcfa(withdrawal.amount)} · {STATUS_LABELS[withdrawal.status] || withdrawal.status} ·{' '}
                {formatDate(withdrawal.createdAt, false)}
              </div>
            ))}
            {detail.deposits.length === 0 && detail.withdrawals.length === 0 && (
              <div className="list-sub">Aucun mouvement de fonds.</div>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

function SettingsForm({
  data,
  onSaved,
  onError,
}: {
  data: PlatformSettings;
  onSaved: (next: PlatformSettings) => void;
  onError: (message: string) => void;
}) {
  const { push } = useToast();
  const [mins, setMins] = useState<string[]>(data.vipTiers.map((tier) => String(tier.min)));
  const [rates, setRates] = useState<string[]>(data.teamLevels.map((level) => String(Math.round(level.rate * 100))));
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await api.patch('/api/admin/settings', {
        vipTiers: mins.map((value) => Number(value)),
        teamLevels: rates.map((value) => Number(value) / 100),
      });
      push('Paliers VIP et commissions enregistrés.', 'success');
      onSaved(await api.get<PlatformSettings>('/api/admin/settings'));
    } catch (err) {
      onError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card title="Paliers VIP & commissions" icon={<Settings2 size={15} />}>
      <form className="stack-sm" onSubmit={submit}>
        <div>
          <div className="list-title" style={{ marginBottom: 8 }}>
            <Percent size={14} /> Seuils VIP (investissement cumulé en FCFA)
          </div>
          <div className="filters">
            {mins.map((value, index) => (
              <Field key={`vip-${index}`} label={`VIP ${index}`}>
                <Input
                  type="number"
                  min={0}
                  value={value}
                  disabled={index === 0}
                  onChange={(e) => {
                    const next = [...mins];
                    next[index] = e.target.value;
                    setMins(next);
                  }}
                  required
                />
              </Field>
            ))}
          </div>
        </div>
        <div>
          <div className="list-title" style={{ marginBottom: 8 }}>
            Commissions de parrainage (%)
          </div>
          <div className="filters">
            {rates.map((value, index) => (
              <Field key={`rate-${index}`} label={`Niveau ${data.teamLevels[index]?.label || index + 1}`}>
                <Input
                  type="number"
                  min={0}
                  max={50}
                  step="0.5"
                  value={value}
                  onChange={(e) => {
                    const next = [...rates];
                    next[index] = e.target.value;
                    setRates(next);
                  }}
                  required
                />
              </Field>
            ))}
          </div>
        </div>
        <Button type="submit" variant="cyan" loading={saving} icon={<Check size={15} />}>
          Enregistrer les paramètres
        </Button>
      </form>
    </Card>
  );
}

function MachineEditor({
  machine,
  onSaved,
  onError,
  onCancel,
}: {
  machine: AdminMachine;
  onSaved: () => Promise<void>;
  onError: (message: string) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState({
    name: machine.name,
    price: String(machine.price),
    dailyIncome: String(machine.dailyIncome),
    cycleDays: String(machine.cycleDays),
  });
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await api.patch(`/api/admin/machines/${machine.id}`, {
        name: form.name,
        price: Number(form.price),
        dailyIncome: Number(form.dailyIncome),
        cycleDays: Number(form.cycleDays),
      });
      await onSaved();
    } catch (err) {
      onError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="stack-sm" style={{ marginTop: 10 }} onSubmit={submit}>
      <div className="filters">
        <Field label="Nom">
          <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={3} />
        </Field>
        <Field label="Prix (FCFA)">
          <Input type="number" min={1} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
        </Field>
        <Field label="Revenu / jour">
          <Input
            type="number"
            min={1}
            value={form.dailyIncome}
            onChange={(e) => setForm({ ...form, dailyIncome: e.target.value })}
            required
          />
        </Field>
        <Field label="Cycle (jours)">
          <Input
            type="number"
            min={1}
            value={form.cycleDays}
            onChange={(e) => setForm({ ...form, cycleDays: e.target.value })}
            required
          />
        </Field>
      </div>
      <div className="row">
        <Button type="submit" size="sm" variant="cyan" loading={saving} icon={<Check size={14} />}>
          Enregistrer
        </Button>
        <Button type="button" size="sm" variant="ghost" icon={<X size={14} />} onClick={onCancel}>
          Annuler
        </Button>
      </div>
    </form>
  );
}

function MachineForm({ onCreated, onError }: { onCreated: () => Promise<void>; onError: (message: string) => void }) {
  const { push } = useToast();
  const [form, setForm] = useState({ code: '', name: '', tier: '0', price: '', dailyIncome: '', cycleDays: '' });
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await api.post('/api/admin/machines', {
        code: form.code,
        name: form.name,
        tier: Number(form.tier),
        price: Number(form.price),
        dailyIncome: Number(form.dailyIncome),
        cycleDays: Number(form.cycleDays),
      });
      push('Machine créée.', 'success');
      setForm({ code: '', name: '', tier: '0', price: '', dailyIncome: '', cycleDays: '' });
      await onCreated();
    } catch (err) {
      onError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card title="Ajouter une machine" icon={<Cpu size={15} />}>
      <form className="stack-sm" onSubmit={submit}>
        <div className="filters">
          <Field label="Code">
            <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="V7" required />
          </Field>
          <Field label="Nom">
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Titan X" required minLength={3} />
          </Field>
          <Field label="Niveau">
            <Select value={form.tier} onChange={(e) => setForm({ ...form, tier: e.target.value })}>
              {[0, 1, 2, 3, 4, 5, 6].map((tier) => (
                <option key={tier} value={tier}>
                  V{tier}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Prix (FCFA)">
            <Input type="number" min={1} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
          </Field>
          <Field label="Revenu / jour">
            <Input type="number" min={1} value={form.dailyIncome} onChange={(e) => setForm({ ...form, dailyIncome: e.target.value })} required />
          </Field>
          <Field label="Cycle (jours)">
            <Input type="number" min={1} value={form.cycleDays} onChange={(e) => setForm({ ...form, cycleDays: e.target.value })} required />
          </Field>
        </div>
        <Button type="submit" variant="cyan" loading={saving} icon={<Cpu size={15} />}>
          Créer la machine
        </Button>
      </form>
    </Card>
  );
}

function NotificationForm({ onSent, onError }: { onSent: () => Promise<void>; onError: (message: string) => void }) {
  const { push } = useToast();
  const [form, setForm] = useState({ title: '', body: '', kind: 'info', userId: '' });
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await api.post('/api/admin/notifications', {
        title: form.title,
        body: form.body,
        kind: form.kind,
        userId: form.userId ? Number(form.userId) : undefined,
      });
      push('Notification envoyée.', 'success');
      setForm({ title: '', body: '', kind: 'info', userId: '' });
      await onSent();
    } catch (err) {
      onError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card title="Envoyer une notification" icon={<Bell size={15} />}>
      <form className="stack-sm" onSubmit={submit}>
        <Field label="Titre">
          <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required minLength={3} maxLength={120} />
        </Field>
        <Field label="Message">
          <textarea
            className="input"
            rows={3}
            value={form.body}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
            required
            minLength={3}
            maxLength={600}
          />
        </Field>
        <div className="filters">
          <Field label="Type">
            <Select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
              <option value="info">Information</option>
              <option value="deposit">Recharge</option>
              <option value="withdrawal">Retrait</option>
              <option value="support">Support</option>
              <option value="bonus">Bonus</option>
            </Select>
          </Field>
          <Field label="Identifiant interne (vide = tous)">
            <Input value={form.userId} onChange={(e) => setForm({ ...form, userId: e.target.value })} inputMode="numeric" placeholder="Ex. 12" />
          </Field>
        </div>
        <Button type="submit" variant="cyan" loading={saving} icon={<Bell size={15} />}>
          Envoyer
        </Button>
      </form>
    </Card>
  );
}

type PaymentAdminConfig = {
  provider: string;
  mode: 'sandbox' | 'live' | 'simulated';
  automated: boolean;
  country: string;
  currency: string;
  baseUrl: string;
  returnUrl: string;
  apiKey: { configured: boolean; hint: string | null; source: string };
  webhookSecret: { configured: boolean; hint: string | null; source: string };
  networks: string[];
  networkLabels: Record<string, string>;
  webhookUrl: string | null;
  updatedAt: string | null;
};

const SOURCE_LABELS: Record<string, string> = {
  database: 'panneau admin',
  environment: 'variables serveur',
  disabled: 'désactivée',
  none: 'non renseignée',
};

function modeLabel(mode: PaymentAdminConfig['mode']) {
  if (mode === 'live') return 'Production';
  if (mode === 'sandbox') return 'Sandbox (test)';
  return 'Non configuré';
}

function PaymentSettingsTab({ onError }: { onError: (message: string) => void }) {
  const { push } = useToast();
  const [data, setData] = useState<PaymentAdminConfig | null>(null);
  const [form, setForm] = useState({
    apiKey: '',
    webhookSecret: '',
    baseUrl: '',
    country: 'BF',
    currency: 'XOF',
    returnUrl: '',
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [test, setTest] = useState<{ ok: boolean; message: string } | null>(null);

  const apply = useCallback((next: PaymentAdminConfig) => {
    setData(next);
    setForm((current) => ({
      ...current,
      baseUrl: next.baseUrl,
      country: next.country,
      currency: next.currency,
      returnUrl: next.returnUrl,
    }));
  }, []);

  useEffect(() => {
    let active = true;
    api
      .get<PaymentAdminConfig>('/api/admin/payments/config')
      .then((next) => {
        if (active) apply(next);
      })
      .catch((err) => {
        if (active) onError(errorMessage(err));
      });
    return () => {
      active = false;
    };
  }, [apply, onError]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy('save');
    onError('');
    setTest(null);
    try {
      const next = await api.patch<PaymentAdminConfig>('/api/admin/payments/config', {
        apiKey: form.apiKey.trim() || undefined,
        webhookSecret: form.webhookSecret.trim() || undefined,
        baseUrl: form.baseUrl.trim(),
        country: form.country.trim(),
        currency: form.currency.trim(),
        returnUrl: form.returnUrl.trim(),
      });
      apply(next);
      setForm((current) => ({ ...current, apiKey: '', webhookSecret: '' }));
      push('Configuration AlphaPay enregistrée.', 'success');
    } catch (err) {
      onError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function runTest() {
    setBusy('test');
    onError('');
    setTest(null);
    try {
      const result = await api.post<{ ok: boolean; message: string }>('/api/admin/payments/test', {});
      setTest({ ok: true, message: result.message });
      push('Connexion AlphaPay vérifiée.', 'success');
    } catch (err) {
      setTest({ ok: false, message: errorMessage(err) });
    } finally {
      setBusy(null);
    }
  }

  async function disable() {
    if (!window.confirm("Désactiver l'automatisation AlphaPay ? Les clés enregistrées seront effacées et les recharges/retraits repasseront en validation manuelle.")) {
      return;
    }
    setBusy('clear');
    onError('');
    setTest(null);
    try {
      const next = await api.post<PaymentAdminConfig>('/api/admin/payments/config/clear', {});
      apply(next);
      setForm((current) => ({ ...current, apiKey: '', webhookSecret: '' }));
      push('Automatisation AlphaPay désactivée.', 'success');
    } catch (err) {
      onError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function copyWebhook() {
    if (!data?.webhookUrl) return;
    try {
      await navigator.clipboard.writeText(data.webhookUrl);
      push("URL du webhook copiée.", 'success');
    } catch {
      onError("Impossible de copier automatiquement : sélectionnez l'URL manuellement.");
    }
  }

  if (data === null) return <Spinner />;

  return (
    <>
      <Card title="État de l'intégration AlphaPay" icon={<CreditCard size={15} />}>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <Badge tone={data.automated ? 'cyan' : 'orange'}>{data.automated ? 'Automatisé' : 'Non configuré'}</Badge>
          <Badge tone="muted">{modeLabel(data.mode)}</Badge>
          <Badge tone={data.webhookSecret.configured ? 'cyan' : 'muted'}>
            Webhook {data.webhookSecret.configured ? 'signé' : 'absent'}
          </Badge>
          <Badge tone="muted">
            {data.country} · {data.currency}
          </Badge>
        </div>
        <div className="list" style={{ marginTop: 12 }}>
          <div className="list-row">
            <div className="list-main">
              <div className="list-title">Clé API</div>
              <div className="list-sub">
                {data.apiKey.configured
                  ? `${data.apiKey.hint} · source : ${SOURCE_LABELS[data.apiKey.source] || data.apiKey.source}`
                  : 'Aucune clé enregistrée — les recharges et retraits restent validés manuellement par un administrateur.'}
              </div>
            </div>
          </div>
          <div className="list-row">
            <div className="list-main">
              <div className="list-title">Adresse de l'API</div>
              <div className="list-sub" style={{ wordBreak: 'break-all' }}>
                {data.baseUrl}
              </div>
            </div>
          </div>
          <div className="list-row">
            <div className="list-main">
              <div className="list-title">Réseaux mobile money</div>
              <div className="list-sub">
                {data.networks.map((code) => data.networkLabels[code] || code).join(' · ')}
              </div>
            </div>
          </div>
          {data.updatedAt && (
            <div className="list-row">
              <div className="list-main">
                <div className="list-title">Dernière modification</div>
                <div className="list-sub">{formatDate(data.updatedAt)}</div>
              </div>
            </div>
          )}
        </div>
      </Card>

      <Card title="Clés et paramètres" icon={<KeyRound size={15} />}>
        <form className="stack-sm" onSubmit={submit}>
          <Field label={data.apiKey.configured ? `Clé API (actuelle : ${data.apiKey.hint})` : 'Clé API AlphaPay'}>
            <Input
              type="password"
              autoComplete="off"
              value={form.apiKey}
              onChange={(e) => setForm({ ...form, apiKey: e.target.value })}
              placeholder="sk_test_... ou sk_live_..."
            />
          </Field>
          <Field
            label={
              data.webhookSecret.configured
                ? `Secret webhook (actuel : ${data.webhookSecret.hint})`
                : 'Secret webhook'
            }
          >
            <Input
              type="password"
              autoComplete="off"
              value={form.webhookSecret}
              onChange={(e) => setForm({ ...form, webhookSecret: e.target.value })}
              placeholder="Secret de signature fourni par AlphaPay"
            />
          </Field>
          <div className="filters">
            <Field label="URL de base de l'API">
              <Input
                value={form.baseUrl}
                onChange={(e) => setForm({ ...form, baseUrl: e.target.value })}
                placeholder="https://api.alphapay.me/api/v1"
              />
            </Field>
            <Field label="Pays">
              <Input
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value.toUpperCase() })}
                maxLength={2}
                placeholder="BF"
              />
            </Field>
            <Field label="Devise">
              <Input
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })}
                maxLength={3}
                placeholder="XOF"
              />
            </Field>
          </div>
          <Field label="URL de retour après paiement (optionnel)">
            <Input
              value={form.returnUrl}
              onChange={(e) => setForm({ ...form, returnUrl: e.target.value })}
              placeholder="https://votre-domaine/portefeuille"
            />
          </Field>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <Button type="submit" variant="cyan" loading={busy === 'save'} icon={<Check size={15} />}>
              Enregistrer
            </Button>
            <Button
              type="button"
              variant="ghost"
              loading={busy === 'test'}
              icon={<PlugZap size={15} />}
              onClick={() => void runTest()}
            >
              Tester la connexion
            </Button>
            <Button
              type="button"
              variant="ghost"
              loading={busy === 'clear'}
              icon={<Trash2 size={15} />}
              onClick={() => void disable()}
            >
              Désactiver
            </Button>
          </div>
          {test && <Notice tone={test.ok ? 'info' : 'warning'}>{test.message}</Notice>}
        </form>
      </Card>

      <Card title="Webhook de confirmation" icon={<PlugZap size={15} />}>
        <p className="page-sub" style={{ marginTop: 0 }}>
          Collez cette URL dans votre tableau de bord AlphaPay (section Webhooks) pour que les recharges et les
          retraits soient confirmés automatiquement, sans intervention manuelle.
        </p>
        <div className="list-row">
          <div className="list-main">
            <div className="list-title" style={{ wordBreak: 'break-all' }}>
              {data.webhookUrl || 'URL indisponible'}
            </div>
            <div className="list-sub">
              {data.webhookSecret.configured
                ? 'Secret de signature configuré : les notifications sont vérifiées.'
                : 'Secret manquant : les notifications seront refusées jusqu’à son enregistrement.'}
            </div>
          </div>
        </div>
        <div className="row" style={{ flexWrap: 'wrap', marginTop: 12 }}>
          <Button
            type="button"
            variant="cyan"
            icon={<Copy size={15} />}
            disabled={!data.webhookUrl}
            onClick={() => void copyWebhook()}
          >
            Copier l'URL
          </Button>
        </div>
      </Card>

      <Notice tone="info">
        Les clés sont stockées côté serveur et ne sont jamais renvoyées en clair à l'interface. Le mode sandbox ou
        production est déduit du préfixe (sk_test_ / sk_live_). Sans clé enregistrée, la plateforme continue de
        fonctionner en mode manuel clairement signalé aux membres.
      </Notice>
    </>
  );
}
