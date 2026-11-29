import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  CheckCheck,
  Coins,
  Copy,
  Cpu,
  Dices,
  FileText,
  IdCard,
  KeyRound,
  LifeBuoy,
  LogOut,
  Save,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Badge, Button, Card, Empty, Field, Input, Notice, Progress, Select, Spinner } from '../components/ui';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { api, errorMessage } from '../lib/api';
import {
  METHOD_LABELS,
  STATUS_LABELS,
  TRANSACTION_LABELS,
  fcfa,
  formatDate,
  signedFcfa,
  todayInput,
} from '../lib/format';
import type { Notification, PayoutAccount, Transaction, UserMachine } from '../lib/types';

function Head({ title, sub, back }: { title: string; sub?: string; back?: string }) {
  return (
    <div className="page-head">
      <div>
        {back && (
          <Link to={back} className="btn btn-ghost btn-sm">
            <ArrowLeft size={14} /> Retour
          </Link>
        )}
        <h1 className="page-title" style={back ? { marginTop: 8 } : undefined}>
          {title}
        </h1>
        {sub && <p className="page-sub">{sub}</p>}
      </div>
    </div>
  );
}

function KV({ label, value, positive }: { label: string; value: string; positive?: boolean }) {
  return (
    <div className="list-row">
      <div className="list-main">
        <div className="list-sub">{label}</div>
      </div>
      <div className={`list-amount ${positive ? 'amount-pos' : ''}`.trim()}>{value}</div>
    </div>
  );
}

export function MyMachinesPage() {
  const [items, setItems] = useState<UserMachine[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<{ machines: UserMachine[] }>('/api/machines/mine')
      .then((data) => setItems(data.machines || []))
      .catch((err) => setError(errorMessage(err)));
  }, []);

  return (
    <div className="stack">
      <Head title="Mes machines" sub="Cycles actifs, revenus simulés et échéances." back="/moi" />
      {error && <Notice>{error}</Notice>}
      {items === null ? (
        <Spinner label="Chargement de vos machines…" />
      ) : items.length === 0 ? (
        <Card>
          <Empty icon={<Cpu size={20} />} title="Aucune machine activée" text="Achetez une machine pour démarrer un cycle." />
          <Link to="/machines" className="btn btn-cyan btn-sm" style={{ marginTop: 12 }}>
            Ouvrir la boutique
          </Link>
        </Card>
      ) : (
        <div className="grid-2">
          {items.map((machine) => (
            <Card
              key={machine.id}
              title={`${machine.code} · ${machine.name}`}
              icon={<Cpu size={15} />}
              action={
                <Badge tone={machine.status === 'active' ? 'cyan' : 'muted'}>
                  {machine.status === 'active' ? 'Actif' : 'Terminé'}
                </Badge>
              }
            >
              <div className="list">
                <KV label="Prix payé" value={fcfa(machine.pricePaid)} />
                <KV label="Revenu journalier" value={fcfa(machine.dailyIncome)} />
                <KV label="Revenus générés" value={fcfa(machine.earned)} positive />
                <KV label="Jours restants" value={String(machine.daysLeft)} />
              </div>
              <div style={{ marginTop: 12 }}>
                <Progress value={machine.progress} />
                <p className="form-note">
                  Début {formatDate(machine.startedAt, false)} · Fin {formatDate(machine.expiresAt, false)}
                </p>
              </div>
            </Card>
          ))}
        </div>
      )}
      <Notice tone="info">Les revenus affichés sont simulés et ne correspondent à aucun paiement réel.</Notice>
    </div>
  );
}

export function PayoutAccountPage() {
  const { push } = useToast();
  const [account, setAccount] = useState<PayoutAccount | null>(null);
  const [form, setForm] = useState({ holderName: '', method: 'orange_money', walletNumber: '', phone: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<{ account: PayoutAccount | null }>('/api/wallet/payout-account')
      .then((data) => {
        setAccount(data.account || null);
        if (data.account) {
          setForm({
            holderName: data.account.holderName,
            method: data.account.method,
            walletNumber: data.account.walletNumber,
            phone: data.account.phone,
          });
        }
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      const data = await api.put<{ account: PayoutAccount }>('/api/wallet/payout-account', form);
      setAccount(data.account);
      push('Coordonnées de retrait enregistrées.', 'success');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="stack">
      <Head
        title="Compte portefeuille"
        sub="Coordonnées utilisées pour vos demandes de retrait."
        back="/portefeuille"
      />
      {error && <Notice>{error}</Notice>}
      {loading ? (
        <Spinner />
      ) : (
        <div className="grid-2">
          <Card title={account ? 'Modifier mes coordonnées' : 'Enregistrer mes coordonnées'} icon={<IdCard size={15} />}>
            <form className="stack-sm" onSubmit={submit}>
              <Field label="Nom du titulaire" hint="Tel qu'inscrit sur le compte mobile money.">
                <Input
                  value={form.holderName}
                  onChange={(e) => setForm({ ...form, holderName: e.target.value })}
                  placeholder="Nom et prénom"
                  required
                  minLength={3}
                  maxLength={80}
                />
              </Field>
              <Field label="Mode de retrait">
                <Select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
                  {Object.entries(METHOD_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Numéro de portefeuille" hint="8 à 15 chiffres, sans espaces.">
                <Input
                  value={form.walletNumber}
                  onChange={(e) => setForm({ ...form, walletNumber: e.target.value })}
                  placeholder="Ex. 70000000"
                  inputMode="numeric"
                  required
                />
              </Field>
              <Field label="Numéro de téléphone" hint="Numéro joignable pour la confirmation.">
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="Ex. 70000000"
                  inputMode="tel"
                  required
                />
              </Field>
              <Button type="submit" variant="cyan" loading={saving} icon={<Save size={15} />}>
                {account ? 'Mettre à jour' : 'Enregistrer'}
              </Button>
            </form>
          </Card>

          <Card title="Compte enregistré" icon={<ShieldCheck size={15} />}>
            {account ? (
              <div className="list">
                <KV label="Titulaire" value={account.holderName} />
                <KV label="Mode" value={METHOD_LABELS[account.method] || account.method} />
                <KV label="Portefeuille" value={account.walletNumber} />
                <KV label="Téléphone" value={account.phone} />
                <KV label="Dernière mise à jour" value={formatDate(account.updatedAt)} />
              </div>
            ) : (
              <Empty icon={<IdCard size={20} />} title="Aucun compte" text="Renseignez vos coordonnées pour pouvoir retirer." />
            )}
            <Notice tone="warning">
              Un même numéro de portefeuille ne peut pas être associé à deux comptes utilisateurs. Le serveur vérifie ce point à
              l'enregistrement.
            </Notice>
          </Card>
        </div>
      )}
    </div>
  );
}

export function PersonalInfoPage() {
  const { user, refresh } = useAuth();
  const { push } = useToast();
  const [form, setForm] = useState({ fullName: '', email: '', phone: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) setForm({ fullName: user.fullName, email: user.email || '', phone: user.phone });
  }, [user]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.patch('/api/me/profile', form);
      await refresh();
      push('Informations personnelles mises à jour.', 'success');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="stack">
      <Head title="Informations personnelles" sub="Vos données restent privées et rattachées à votre compte." back="/moi" />
      {error && <Notice>{error}</Notice>}
      <Card title="Identité" icon={<IdCard size={15} />}>
        <form className="stack-sm" onSubmit={submit}>
          <Field label="Nom complet">
            <Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required minLength={3} />
          </Field>
          <Field label="Adresse e-mail (facultatif)">
            <Input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="vous@exemple.com"
            />
          </Field>
          <Field label="Numéro de téléphone" hint="Ce numéro sert à la connexion.">
            <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} inputMode="tel" required />
          </Field>
          <div className="row">
            <Button type="submit" variant="cyan" loading={saving} icon={<Save size={15} />}>
              Enregistrer
            </Button>
            <span className="form-note">Identifiant : {user?.publicId}</span>
          </div>
        </form>
      </Card>
    </div>
  );
}

export function SettingsPage() {
  const { logout } = useAuth();
  const { push } = useToast();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (form.newPassword !== form.confirmPassword) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/api/me/password', form);
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      push('Mot de passe modifié.', 'success');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="stack">
      <Head title="Paramètres" sub="Sécurité de votre compte et session." back="/moi" />
      {error && <Notice>{error}</Notice>}
      <div className="grid-2">
        <Card title="Changer de mot de passe" icon={<KeyRound size={15} />}>
          <form className="stack-sm" onSubmit={submit}>
            <Field label="Mot de passe actuel">
              <Input
                type="password"
                value={form.currentPassword}
                onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
                required
                autoComplete="current-password"
              />
            </Field>
            <Field label="Nouveau mot de passe" hint="6 caractères minimum.">
              <Input
                type="password"
                value={form.newPassword}
                onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
                required
                minLength={6}
                autoComplete="new-password"
              />
            </Field>
            <Field label="Confirmer le nouveau mot de passe">
              <Input
                type="password"
                value={form.confirmPassword}
                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                required
                minLength={6}
                autoComplete="new-password"
              />
            </Field>
            <Button type="submit" variant="cyan" loading={saving} icon={<ShieldCheck size={15} />}>
              Mettre à jour
            </Button>
          </form>
        </Card>

        <Card title="Session" icon={<LogOut size={15} />}>
          <p className="page-sub">
            Votre session est protégée par un cookie httpOnly. La déconnexion supprime la session côté serveur.
          </p>
          <Button variant="danger" icon={<LogOut size={15} />} onClick={() => void logout()}>
            Se déconnecter
          </Button>
        </Card>
      </div>
    </div>
  );
}

export function NotificationsPage() {
  const [items, setItems] = useState<Notification[] | null>(null);
  const [error, setError] = useState('');

  async function load() {
    try {
      const data = await api.get<{ items: Notification[] }>('/api/notifications');
      setItems(data.items);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function markAll() {
    await api.post('/api/notifications/read-all').catch(() => null);
    void load();
  }

  return (
    <div className="stack">
      <Head title="Notifications" sub="Messages de la plateforme et du service client." back="/moi" />
      {error && <Notice>{error}</Notice>}
      <Card
        title="Boîte de réception"
        icon={<Bell size={15} />}
        action={
          <Button size="sm" variant="ghost" icon={<CheckCheck size={14} />} onClick={() => void markAll()}>
            Tout marquer lu
          </Button>
        }
      >
        {items === null ? (
          <Spinner />
        ) : items.length === 0 ? (
          <Empty icon={<Bell size={20} />} title="Aucune notification" />
        ) : (
          <div className="list">
            {items.map((item) => (
              <div key={item.id} className="list-row">
                <div className="list-icon">
                  <Bell size={14} />
                </div>
                <div className="list-main">
                  <div className="list-title">
                    {item.title} {!item.read && <Badge tone="cyan">Nouveau</Badge>}
                  </div>
                  <div className="list-sub">{item.body}</div>
                  <div className="list-sub">{formatDate(item.createdAt)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

export function FundsPage() {
  const [items, setItems] = useState<Transaction[] | null>(null);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ type: 'all', from: '', to: '' });

  async function load() {
    setItems(null);
    const params = new URLSearchParams();
    if (filters.type !== 'all') params.set('type', filters.type);
    if (filters.from) params.set('from', filters.from);
    if (filters.to) params.set('to', filters.to);
    try {
      const data = await api.get<{ items: Transaction[] }>(`/api/transactions?${params.toString()}`);
      setItems(data.items);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="stack">
      <Head title="Détails des fonds" sub="Toutes vos opérations financières, simulées et traçables." back="/portefeuille" />
      {error && <Notice>{error}</Notice>}
      <Card title="Filtres" icon={<FileText size={15} />}>
        <form
          className="filters"
          onSubmit={(event) => {
            event.preventDefault();
            void load();
          }}
        >
          <Field label="Type">
            <Select value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value })}>
              <option value="all">Toutes les opérations</option>
              {Object.entries(TRANSACTION_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Du">
            <Input type="date" max={todayInput()} value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
          </Field>
          <Field label="Au">
            <Input type="date" max={todayInput()} value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} />
          </Field>
          <Button type="submit" variant="cyan" size="sm">
            Filtrer
          </Button>
        </form>
      </Card>

      <Card title="Opérations" icon={<Coins size={15} />}>
        {items === null ? (
          <Spinner />
        ) : items.length === 0 ? (
          <Empty icon={<Coins size={20} />} title="Aucune opération" text="Aucune transaction ne correspond à ces filtres." />
        ) : (
          <div className="list">
            {items.map((item) => (
              <div key={item.id} className="list-row">
                <div className="list-main">
                  <div className="list-title">
                    {TRANSACTION_LABELS[item.type] || item.type} <Badge tone={item.simulated ? 'orange' : 'cyan'}>
                      {item.simulated ? 'Simulé' : STATUS_LABELS[item.status] || item.status}
                    </Badge>
                  </div>
                  <div className="list-sub">
                    {item.reference} · {formatDate(item.createdAt)}
                  </div>
                  <div className="list-sub">{item.description}</div>
                </div>
                <div className={`list-amount ${item.amount >= 0 ? 'amount-pos' : ''}`.trim()}>{signedFcfa(item.amount)}</div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

type BonusStatus = {
  claimedToday: boolean;
  lastClaimAt: string | null;
  min: number;
  max: number;
  history: { id: number; title: string; description: string; amount: number; createdAt: string }[];
};

export function BonusPage() {
  const { refresh } = useAuth();
  const { push } = useToast();
  const [status, setStatus] = useState<BonusStatus | null>(null);
  const [error, setError] = useState('');
  const [claiming, setClaiming] = useState(false);

  async function load() {
    try {
      setStatus(await api.get<BonusStatus>('/api/bonus'));
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function claim() {
    setClaiming(true);
    setError('');
    try {
      const result = await api.post<{ amount: number }>('/api/bonus/claim');
      push(`Bonus de ${fcfa(result.amount)} crédité (simulation).`, 'success');
      await Promise.all([load(), refresh()]);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setClaiming(false);
    }
  }

  return (
    <div className="stack">
      <Head title="Bonus chance" sub="Un tirage aléatoire par jour, crédité en simulation." back="/moi" />
      {error && <Notice>{error}</Notice>}
      <Card title="Tirage du jour" icon={<Dices size={15} />}>
        {status === null ? (
          <Spinner />
        ) : (
          <>
            <p className="page-sub">
              Gain aléatoire entre {fcfa(status.min)} et {fcfa(status.max)}. Un seul tirage par jour et par compte.
            </p>
            <Button
              variant="orange"
              onClick={() => void claim()}
              loading={claiming}
              disabled={status.claimedToday}
              icon={<Dices size={15} />}
            >
              {status.claimedToday ? 'Déjà réclamé aujourd’hui' : 'Tenter ma chance'}
            </Button>
            {status.lastClaimAt && <p className="form-note">Dernier tirage : {formatDate(status.lastClaimAt)}</p>}
          </>
        )}
      </Card>

      <Card title="Historique des bonus" icon={<Coins size={15} />}>
        {status === null ? (
          <Spinner />
        ) : status.history.length === 0 ? (
          <Empty icon={<Dices size={20} />} title="Aucun bonus" text="Votre premier tirage apparaîtra ici." />
        ) : (
          <div className="list">
            {status.history.map((row) => (
              <div key={row.id} className="list-row">
                <div className="list-main">
                  <div className="list-title">{row.title}</div>
                  <div className="list-sub">
                    {row.description} · {formatDate(row.createdAt)}
                  </div>
                </div>
                <div className="list-amount amount-pos">{fcfa(row.amount)}</div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

const FAQ = [
  {
    q: 'Les revenus sont-ils réels ?',
    a: 'Non. Toutes les machines, recharges, retraits, bonus et revenus de cette plateforme sont simulés et clairement identifiés. Aucun paiement réel n’est effectué.',
  },
  {
    q: 'Comment fonctionne le parrainage ?',
    a: 'Chaque compte possède un code et un lien. Les achats de vos filleuls génèrent des commissions simulées sur quatre niveaux (A, B, C, D).',
  },
  {
    q: 'Pourquoi mon retrait reste-t-il en attente ?',
    a: 'Les demandes sont vérifiées par un administrateur avant traitement. Vous pouvez suivre leur statut dans le portefeuille.',
  },
  {
    q: 'Que faire si je n’arrive plus à me connecter ?',
    a: 'Utilisez le formulaire ci-dessous en précisant votre numéro de téléphone et votre identifiant utilisateur.',
  },
];

export function SupportPage() {
  const { push } = useToast();
  const [form, setForm] = useState({ subject: '', message: '' });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setSending(true);
    try {
      const data = await api.post<{ message: string }>('/api/support', form);
      push(data.message || 'Demande transmise.', 'success');
      setForm({ subject: '', message: '' });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="stack">
      <Head title="Service client" sub="Une question ? Écrivez à l'équipe d'administration." back="/moi" />
      {error && <Notice>{error}</Notice>}
      <div className="grid-2">
        <Card title="Écrire au support" icon={<LifeBuoy size={15} />}>
          <form className="stack-sm" onSubmit={submit}>
            <Field label="Sujet">
              <Input
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                placeholder="Ex. Problème de connexion"
                required
                minLength={3}
                maxLength={120}
              />
            </Field>
            <Field label="Message" hint="10 caractères minimum, 1200 maximum.">
              <textarea
                className="input"
                rows={5}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                required
                minLength={10}
                maxLength={1200}
              />
            </Field>
            <Button type="submit" variant="cyan" loading={sending} icon={<Save size={15} />}>
              Envoyer la demande
            </Button>
          </form>
        </Card>

        <Card title="Questions fréquentes" icon={<LifeBuoy size={15} />}>
          <div className="list">
            {FAQ.map((item) => (
              <details key={item.q} className="list-row" style={{ display: 'block' }}>
                <summary className="list-title" style={{ cursor: 'pointer' }}>
                  {item.q}
                </summary>
                <p className="list-sub" style={{ marginTop: 6 }}>
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

export function JoinGroupPage() {
  const { user } = useAuth();
  const { push } = useToast();
  const [copied, setCopied] = useState(false);

  if (!user) return <Spinner />;

  const invite = `${window.location.origin}/inscription?ref=${user.referralCode}`;
  const steps = [
    'Copiez votre invitation et partagez-la à vos contacts.',
    'Demandez le lien du groupe officiel via le service client.',
    `Présentez-vous dans le groupe avec votre identifiant ${user.publicId}.`,
    'Suivez les annonces officielles dans vos notifications.',
  ];

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(invite);
      setCopied(true);
      push('Invitation copiée.', 'success');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      push('Copie impossible — sélectionnez le lien manuellement.', 'error');
    }
  }

  return (
    <div className="stack">
      <Head title="Rejoindre le groupe" sub="Communauté officielle des membres SMG." back="/moi" />
      <div className="grid-2">
        <Card title="Votre invitation" icon={<Users size={15} />}>
          <div className="stack-sm">
            <div className="list-row">
              <div className="list-main">
                <div className="list-sub">Code de parrainage</div>
                <div className="list-title">{user.referralCode}</div>
              </div>
              <div className="list-amount">{user.publicId}</div>
            </div>
            <div className="me-link-box">
              <span className="me-link-label">Lien d'invitation</span>
              <span className="me-link-value">{invite}</span>
            </div>
            <Button variant="cyan" block icon={copied ? <CheckCheck size={15} /> : <Copy size={15} />} onClick={() => void copyInvite()}>
              {copied ? 'Invitation copiée' : "Copier l'invitation"}
            </Button>
            <Notice tone="info">
              Le lien d'accès au groupe officiel est transmis par le service client après vérification de votre compte.
            </Notice>
            <Link to="/support" className="btn btn-ghost btn-block">
              Contacter le service client
            </Link>
          </div>
        </Card>

        <Card title="Comment rejoindre" icon={<ShieldCheck size={15} />}>
          <div className="list">
            {steps.map((step, index) => (
              <div className="list-row" key={step}>
                <div className="list-main">
                  <div className="list-sub">Étape {index + 1}</div>
                  <div className="list-title">{step}</div>
                </div>
              </div>
            ))}
          </div>
          <Link to="/notifications" className="btn btn-ghost btn-block" style={{ marginTop: 12 }}>
            Voir mes notifications
          </Link>
        </Card>
      </div>
    </div>
  );
}

export function NotFound() {
  return (
    <div className="stack">
      <Card>
        <Empty icon={<FileText size={22} />} title="Page introuvable" text="Le lien demandé n'existe pas ou a été déplacé." />
        <div className="row" style={{ marginTop: 14 }}>
          <Link to="/" className="btn btn-cyan btn-sm">
            Retour à l'accueil
          </Link>
          <Link to="/machines" className="btn btn-ghost btn-sm">
            Voir les machines
          </Link>
        </div>
      </Card>
    </div>
  );
}
