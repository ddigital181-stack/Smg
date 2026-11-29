import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Package,
  RefreshCw,
  Sparkles,
  Timer,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { Badge, Button, Card, Empty, Modal, Notice, Progress, Spinner } from '../components/ui';
import MachineArt from '../components/MachineArt';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { api, errorMessage, newIdempotencyKey } from '../lib/api';
import { fcfa, formatDate, money } from '../lib/format';
import type { Machine, UserMachine, Wallet as WalletType } from '../lib/types';

const ICONS: Record<string, string> = {
  cpu: '◈',
  chip: '▣',
  server: '▤',
  node: '◉',
  quantum: '✦',
  core: '◍',
  nexus: '✧',
};
void ICONS;

export default function Machines() {
  const { refresh, user } = useAuth();
  const { push } = useToast();
  const [machines, setMachines] = useState<Machine[]>([]);
  const [mine, setMine] = useState<UserMachine[]>([]);
  const [wallet, setWallet] = useState<WalletType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Machine | null>(null);
  const [busy, setBusy] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [shop, owned] = await Promise.all([
        api.get<{ machines: Machine[]; wallet: WalletType }>('/api/machines'),
        api.get<{ machines: UserMachine[] }>('/api/machines/mine'),
      ]);
      setMachines(shop.machines);
      setWallet(shop.wallet);
      setMine(owned.machines);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function openPurchase(machine: Machine) {
    setSelected(machine);
    setIdempotencyKey(newIdempotencyKey('buy'));
  }

  async function confirmPurchase() {
    if (!selected) return;
    setBusy(true);
    try {
      const result = await api.post<{ machine?: UserMachine | null; wallet: WalletType }>(
        `/api/machines/${selected.id}/purchase`,
        { idempotencyKey },
      );
      push(`Machine ${result.machine?.name || selected.name} activée.`, 'success');
      setSelected(null);
      await load();
      await refresh();
    } catch (err) {
      push(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Spinner label="Chargement de la boutique…" />;

  const activeCount = mine.filter((machine) => machine.status === 'active').length;

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="page-title">Machines virtuelles</h1>
          <p className="page-sub">Achetez une puissance de calcul et suivez vos revenus simulés jour après jour.</p>
        </div>
        <Button variant="ghost" size="sm" icon={<RefreshCw size={14} />} onClick={() => void load()}>
          Actualiser
        </Button>
      </div>

      <div className="wallet-strip">
        <div>
          <div className="wallet-strip-label">Solde disponible</div>
          <div className="wallet-strip-value">{fcfa(wallet?.balance)}</div>
        </div>
        <div className="wallet-strip-meta">
          <span>
            <Cpu size={13} /> {activeCount} active(s)
          </span>
          <span>
            <Package size={13} /> {mine.length} au total
          </span>
        </div>
      </div>

      {error && <Notice>{error}</Notice>}

      <Notice>
        Les revenus affichés sont <b>simulés</b> et calculés côté serveur à titre de démonstration. Aucun paiement réel
        n'est effectué : la recharge crédite un solde de test validé par un administrateur.
      </Notice>

      <div className="machine-grid">
        {machines.map((machine) => {
          const affordable = (wallet?.balance || 0) >= machine.price;
          return (
            <article key={machine.id} className="machine-card" style={{ ['--accent' as string]: machine.accent }}>
              <div className="machine-visual">
                <MachineArt variant={machine.icon} accent={machine.accent} />
                <span className="machine-code">{machine.code}</span>
                <div className="machine-glow" />
              </div>
              <div className="machine-body">
                <div className="row-between">
                  <div>
                    <div className="machine-name">{machine.name}</div>
                    <div className="machine-tier">Niveau {machine.tier} · {machine.cycleDays} jours</div>
                  </div>
                  <Badge tone="cyan">{machine.yieldPercent}%</Badge>
                </div>

                <div className="machine-price">{fcfa(machine.price)}</div>

                <dl className="machine-specs">
                  <div>
                    <dt>Revenu / jour</dt>
                    <dd>{fcfa(machine.dailyIncome)}</dd>
                  </div>
                  <div>
                    <dt>Revenu total</dt>
                    <dd>{fcfa(machine.totalReturn)}</dd>
                  </div>
                  <div>
                    <dt>Cycle</dt>
                    <dd>{machine.cycleDays} j</dd>
                  </div>
                  <div>
                    <dt>Rendement</dt>
                    <dd>{machine.yieldPercent}%</dd>
                  </div>
                </dl>

                <Button
                  variant={affordable ? 'cyan' : 'ghost'}
                  block
                  onClick={() => openPurchase(machine)}
                  icon={<Sparkles size={15} />}
                >
                  Acheter
                </Button>
                {!affordable && (
                  <div className="machine-hint">Solde insuffisant — rechargez votre portefeuille.</div>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <Card title="Mes machines" icon={<Cpu size={15} />} hint="Revenus crédités automatiquement toutes les 24 h (simulation)">
        {mine.length === 0 ? (
          <Empty icon={<Cpu size={20} />} title="Aucune machine activée" text="Choisissez une machine dans la boutique." />
        ) : (
          <div className="list">
            {mine.map((machine) => (
              <div key={machine.id} className="list-row">
                <div className="list-icon">
                  <Cpu size={16} />
                </div>
                <div className="list-main">
                  <div className="list-title">
                    {machine.name}{' '}
                    <Badge tone={machine.status === 'active' ? 'success' : 'muted'}>
                      {machine.status === 'active' ? 'Active' : 'Terminée'}
                    </Badge>
                  </div>
                  <div className="list-sub">
                    {fcfa(machine.dailyIncome)}/jour · {machine.daysLeft} j restants · échéance {formatDate(machine.expiresAt, false)}
                  </div>
                  <div style={{ marginTop: 8 }}>
                    <Progress value={machine.progress} />
                  </div>
                </div>
                <div className="list-amount amount-pos">+{money(machine.earned)}</div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(selected)}
        title="Confirmer l'achat"
        onClose={() => (busy ? undefined : setSelected(null))}
        footer={
          <>
            <Button variant="ghost" onClick={() => setSelected(null)} disabled={busy}>
              Annuler
            </Button>
            <Button variant="cyan" onClick={() => void confirmPurchase()} loading={busy} icon={<CheckCircle2 size={15} />}>
              Confirmer l'achat
            </Button>
          </>
        }
      >
        {selected && (
          <div className="stack" style={{ gap: 12 }}>
            <div className="confirm-box">
              <div className="row-between">
                <span>Machine</span>
                <b>
                  {selected.name} ({selected.code})
                </b>
              </div>
              <div className="row-between">
                <span>Prix</span>
                <b>{fcfa(selected.price)}</b>
              </div>
              <div className="row-between">
                <span>Revenu journalier</span>
                <b>{fcfa(selected.dailyIncome)}</b>
              </div>
              <div className="row-between">
                <span>Cycle</span>
                <b>{selected.cycleDays} jours</b>
              </div>
              <div className="row-between">
                <span>Revenu total théorique</span>
                <b>{fcfa(selected.totalReturn)}</b>
              </div>
              <div className="row-between">
                <span>Solde après achat</span>
                <b>{fcfa((wallet?.balance || 0) - selected.price)}</b>
              </div>
            </div>
            <Notice>
              Opération <b>simulée</b> : le montant est débité de votre solde de test et un historique traçable est
              enregistré. Une commission de parrainage peut être versée à votre réseau.
            </Notice>
            {user && <div className="muted small">Compte : {user.publicId}</div>}
          </div>
        )}
      </Modal>

      <div className="row" style={{ justifyContent: 'center' }}>
        <span className="muted small">
          <Timer size={12} /> Les crédits sont calculés par le serveur, jamais par le navigateur.
        </span>
        <span className="muted small">
          <TrendingUp size={12} /> Rendement = revenu total / prix.
        </span>
        <span className="muted small">
          <Wallet size={12} /> Paiements réels indisponibles : voir la page Portefeuille.
        </span>
      </div>
      <div className="row" style={{ justifyContent: 'center' }}>
        <span className="muted small">
          <AlertTriangle size={12} /> Toute tentative de double achat est bloquée par clé d'idempotence.
        </span>
        <span className="muted small">
          <ArrowRight size={12} /> Les revenus s'arrêtent à la fin du cycle.
        </span>
      </div>
    </div>
  );
}
