import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  BarChart3,
  Bell,
  Check,
  Coins,
  Cpu,
  Landmark,
  Search,
  ShieldCheck,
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

type Tab = 'overview' | 'users' | 'machines' | 'deposits' | 'withdrawals' | 'transactions' | 'referrals' | 'notifications';

const TABS: { id: Tab; label: string; icon: typeof Users }[] = [
  { id: 'overview', label: 'Vue d’ensemble', icon: BarChart3 },
  { id: 'users', label: 'Utilisateurs', icon: Users },
  { id: 'machines', label: 'Machines & prix', icon: Cpu },
  { id: 'deposits', label: 'Recharges', icon: Landmark },
  { id: 'withdrawals', label: 'Retraits', icon: Coins },
  { id: 'transactions', label: 'Transactions', icon: Coins },
  { id: 'referrals', label: 'Parrainage', icon: Users },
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
  const [txFilter, setTxFilter] = useState('all');
  const [txSearch, setTxSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('pending');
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
    if (tab === 'users') void loadUsers(search);
    if (tab === 'machines' && machines === null) {
      api
        .get<{ items: AdminMachine[] }>('/api/admin/machines')
        .then((data) => setMachines(data.items))
        .catch((err) => setError(errorMessage(err)));
    }
    if (tab === 'deposits') void loadDeposits(statusFilter);
    if (tab === 'withdrawals') void loadWithdrawals(statusFilter);
    if (tab === 'transactions') void loadTxs(txFilter, txSearch);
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

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="page-title">Espace administrateur</h1>
          <p className="page-sub">Gestion des comptes, machines, transactions et communications.</p>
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
              <StatTile label="Comptes actifs" value={String(stats.activeUsers)} tone="cyan" />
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
          <Notice tone="info">
            Toutes les opérations financières de la plateforme sont simulées. Les décisions administratives sont journalisées.
          </Notice>
        </>
      )}

      {tab === 'users' && (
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
                      <div className="row" style={{ marginTop: 8 }}>
                        <Button
                          size="sm"
                          variant={row.isActive ? 'ghost' : 'cyan'}
                          onClick={async () => {
                            await api.patch(`/api/admin/machines/${row.id}`, { isActive: !row.isActive }).catch((err) => setError(errorMessage(err)));
                            const data = await api.get<{ items: AdminMachine[] }>('/api/admin/machines');
                            setMachines(data.items);
                          }}
                        >
                          {row.isActive ? 'Désactiver' : 'Activer'}
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <MachineForm
            onCreated={async () => {
              const data = await api.get<{ items: AdminMachine[] }>('/api/admin/machines');
              setMachines(data.items);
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
                      {TRANSACTION_LABELS[row.type] || row.type} <Badge tone={row.simulated ? 'orange' : 'cyan'}>{row.simulated ? 'Simulé' : STATUS_LABELS[row.status] || row.status}</Badge>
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
