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

      <section className="balance-card balance-card-compact" aria-label="Solde disponible">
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
          <span className="balance-number">{money(wallet?.balance ?? 0)}</span>
          <span className="balance-currency">FCFA</span>
        </div>
        <div className="balance-metrics">
          <div className="balance-metric">
            <span className="balance-metric-label">
              <Cpu size={12} /> Machines actives
            </span>
            <span className="balance-metric-value">{activeCount}</span>
          </div>
          <div className="balance-metric">
            <span className="balance-metric-label">
              <Package size={12} /> Machines au total
            </span>
            <span className="balance-metric-value">{mine.length}</span>
          </div>
        </div>
      </section>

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
                <div className="machine-glow" />
                <span className="machine-code">{machine.code}</span>
                <span className="machine-tier-chip">Niveau {machine.tier}</span>
              </div>
              <div className="machine-body">
                <div className="machine-head">
                  <h3 className="machine-name">{machine.name}</h3>
                  <span className="machine-yield">
                    <TrendingUp size={12} /> {machine.yieldPercent}%
                  </span>
                </div>

                <div className="machine-price-row">
                  <span className="machine-price">{money(machine.price)}</span>
                  <span className="machine-price-unit">FCFA</span>
                </div>

                <div className="machine-specs">
                  <div className="machine-spec">
                    <span className="machine-spec-label">Revenu / jour</span>
                    <span className="machine-spec-value">{fcfa(machine.dailyIncome)}</span>
                  </div>
                  <div className="machine-spec">
                    <span className="machine-spec-label">Revenu total</span>
                    <span className="machine-spec-value">{fcfa(machine.totalReturn)}</span>
                  </div>
                  <div className="machine-spec">
                    <span className="machine-spec-label">Durée du cycle</span>
                    <span className="machine-spec-value">{machine.cycleDays} jours</span>
                  </div>
                  <div className="machine-spec">
                    <span className="machine-spec-label">Rendement</span>
                    <span className="machine-spec-value">{machine.yieldPercent}%</span>
                  </div>
                </div>

                <button
                  type="button"
                  className={affordable ? 'machine-buy' : 'machine-buy machine-buy-muted'}
                  onClick={() => openPurchase(machine)}
                >
                  <Sparkles size={15} />
                  <span>Acheter</span>
                  <ArrowRight size={15} />
                </button>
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
