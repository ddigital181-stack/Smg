import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BatteryCharging,
  Building2,
  CheckCircle2,
  Coins,
  CreditCard,
  Landmark,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Wallet as WalletIcon,
} from 'lucide-react';
import { Badge, Button, Card, Empty, Field, Input, Modal, Notice, Select, Spinner, StatCard } from '../components/ui';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { api, errorMessage } from '../lib/api';
import {
  fcfa,
  formatDate,
  METHOD_LABELS,
  money,
  signedFcfa,
  STATUS_LABELS,
  TRANSACTION_LABELS,
} from '../lib/format';
import type { Deposit, PayoutAccount, PaymentInfo, PaymentIntentResult, Transaction, Wallet, Withdrawal } from '../lib/types';

type WalletResponse = {
  wallet: Wallet;
  deposits: Deposit[];
  withdrawals: Withdrawal[];
  payoutAccount: PayoutAccount | null;
  payment?: PaymentInfo;
};

const METHODS = ['orange_money', 'moov_money', 'wave', 'virement'];
type Tab = 'deposits' | 'withdrawals' | 'funds';

export default function WalletPage() {
  const { refresh } = useAuth();
  const { push } = useToast();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<WalletResponse | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [tab, setTab] = useState<Tab>('deposits');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [depositOpen, setDepositOpen] = useState(params.get('action') === 'deposit');
  const [withdrawOpen, setWithdrawOpen] = useState(params.get('action') === 'withdraw');
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState<string | null>(null);
  const [pendingPayment, setPendingPayment] = useState<{
    depositId: number | null;
    reference: string;
    amount: number;
    method: string;
    message: string;
    status: string;
  } | null>(null);

  const [depositForm, setDepositForm] = useState({ amount: '', method: 'orange_money', phone: '' });
  const [withdrawForm, setWithdrawForm] = useState({
    amount: '',
    holderName: '',
    method: 'orange_money',
    accountNumber: '',
    phone: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [walletData, tx] = await Promise.all([
        api.get<WalletResponse>('/api/wallet'),
        api.get<{ items: Transaction[] }>('/api/transactions'),
      ]);
      setData(walletData);
      setTransactions(tx.items);
      if (walletData.payoutAccount) {
        setWithdrawForm((current) => ({
          ...current,
          holderName: walletData.payoutAccount!.holderName,
          method: walletData.payoutAccount!.method,
          accountNumber: walletData.payoutAccount!.walletNumber,
          phone: walletData.payoutAccount!.phone,
        }));
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const action = params.get('action');
    if (action === 'deposit') setDepositOpen(true);
    if (action === 'withdraw') setWithdrawOpen(true);
  }, [params]);

  function closeModals() {
    setDepositOpen(false);
    setWithdrawOpen(false);
    if (params.get('action')) {
      params.delete('action');
      setParams(params, { replace: true });
    }
  }

  const wallet = data?.wallet;

  const totalIn = useMemo(
    () => transactions.filter((item) => item.amount > 0).reduce((sum, item) => sum + item.amount, 0),
    [transactions],
  );

  async function submitDeposit() {
    const amount = Number(depositForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      push('Saisissez un montant valide.', 'error');
      return;
    }
    if (depositForm.phone.replace(/\D/g, '').length < 8) {
      push('Numéro de paiement invalide.', 'error');
      return;
    }
    setBusy(true);
    try {
      const result = await api.post<PaymentIntentResult & { depositId?: number | null }>(
        '/api/wallet/deposit',
        { ...depositForm, amount },
      );
      const depositId = typeof result.depositId === 'number' ? result.depositId : null;
      if (result.automated) {
        setPendingPayment({
          depositId,
          reference: result.reference,
          amount,
          method: depositForm.method,
          message:
            result.instructions ||
            'Une demande de paiement a été envoyée sur votre téléphone. Saisissez votre code mobile money pour confirmer.',
          status: 'pending',
        });
        push('Demande envoyée — validez le paiement sur votre téléphone.', 'success');
      } else {
        setPendingPayment(null);
        push('Demande de recharge enregistrée — validation par un administrateur.', 'success');
      }
      setDepositForm({ amount: '', method: 'orange_money', phone: '' });
      closeModals();
      setTab('deposits');
      await load();
      await refresh();
    } catch (err) {
      push(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function syncPayment(kind: 'deposit' | 'withdrawal', id: number) {
    const key = `${kind === 'deposit' ? 'd' : 'w'}${id}`;
    setSyncing(key);
    try {
      const path =
        kind === 'deposit' ? `/api/wallet/deposit/${id}/sync` : `/api/wallet/withdrawal/${id}/sync`;
      const result = await api.post<{ status: string; message?: string | null }>(path, {});
      const settled = result.status === 'approved' || result.status === 'paid';
      push(
        result.message ||
          (settled
            ? 'Paiement confirmé — votre solde a été mis à jour.'
            : result.status === 'rejected'
              ? 'Paiement non abouti — la demande a été annulée.'
              : 'Paiement toujours en attente chez le fournisseur.'),
        settled ? 'success' : result.status === 'rejected' ? 'error' : 'info',
      );
      await load();
      await refresh();
    } catch (err) {
      push(errorMessage(err), 'error');
    } finally {
      setSyncing(null);
    }
  }

  const pollDeposit = useCallback(
    async (id: number) => {
      try {
        const result = await api.post<{ status: string; message?: string | null }>(
          `/api/wallet/deposit/${id}/sync`,
          {},
        );
        const status = String(result.status || 'pending');
        setPendingPayment((current) =>
          current && current.depositId === id
            ? { ...current, status, message: result.message || current.message }
            : current,
        );
        if (status === 'approved' || status === 'rejected') {
          await load();
          await refresh();
          push(
            status === 'approved'
              ? 'Paiement confirmé — votre solde a été crédité.'
              : result.message || 'Paiement non abouti — la demande a été annulée.',
            status === 'approved' ? 'success' : 'error',
          );
        }
      } catch {
        // Silencieux : le suivi automatique retentera dans quelques secondes.
      }
    },
    [load, refresh, push],
  );

  // Suivi automatique tant que le paiement est en attente — aucune redirection.
  useEffect(() => {
    if (!pendingPayment?.depositId || pendingPayment.status !== 'pending') return;
    const id = window.setTimeout(() => {
      void pollDeposit(pendingPayment.depositId as number);
    }, 5000);
    return () => window.clearTimeout(id);
  }, [pendingPayment, pollDeposit]);

  async function submitWithdraw() {
    const amount = Number(withdrawForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      push('Saisissez un montant valide.', 'error');
      return;
    }
    if (withdrawForm.holderName.trim().length < 3) {
      push('Indiquez le nom du titulaire du compte.', 'error');
      return;
    }
    if (withdrawForm.accountNumber.replace(/\D/g, '').length < 6) {
      push('Numéro de compte ou de portefeuille invalide.', 'error');
      return;
    }
    setBusy(true);
    try {
      const result = await api.post<PaymentIntentResult>('/api/wallet/withdraw', { ...withdrawForm, amount });
      push(
        result.automated
          ? 'Retrait envoyé au fournisseur — suivez son statut ci-dessous.'
          : 'Demande de retrait enregistrée — validation par un administrateur.',
        'success',
      );
      setWithdrawForm((current) => ({ ...current, amount: '' }));
      closeModals();
      setTab('withdrawals');
      await load();
      await refresh();
    } catch (err) {
      push(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  if (loading && !data) return <Spinner label="Chargement du portefeuille…" />;

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="page-title">Portefeuille</h1>
          <p className="page-sub">Solde, recharges et retraits — chaque mouvement est enregistré et vérifié côté serveur.</p>
        </div>
        <Button variant="ghost" size="sm" icon={<RefreshCw size={14} />} onClick={() => void load()}>
          Actualiser
        </Button>
      </div>

      {error && <Notice>{error}</Notice>}

      {data?.payment && (
        <Notice>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={15} />
            {data.payment.automated
              ? `Paiements automatisés via ${data.payment.provider} (${data.payment.mode === 'live' ? 'production' : 'sandbox'}) — Orange Money et Moov Money.`
              : 'Paiements automatisés non configurés : recharges et retraits restent validés par un administrateur. Aucun débit automatique.'}
          </span>
        </Notice>
      )}

      {pendingPayment && (
        <div className="pay-panel">
          <div className="pay-head">
            <span
              className="pay-pulse"
              style={
                pendingPayment.status === 'pending'
                  ? undefined
                  : { background: pendingPayment.status === 'approved' ? '#00E5A0' : '#FF5C8A', animation: 'none' }
              }
            />
            <div style={{ flex: 1, minWidth: 0 }}>
              <strong style={{ fontSize: 14 }}>
                Recharge {money(pendingPayment.amount)} FCFA —{' '}
                {pendingPayment.status === 'approved'
                  ? 'payée'
                  : pendingPayment.status === 'rejected'
                    ? 'non aboutie'
                    : 'en attente de validation'}
              </strong>
              <div className="list-sub" style={{ marginTop: 3 }}>
                Réf. {pendingPayment.reference} · {METHOD_LABELS[pendingPayment.method] || pendingPayment.method}
              </div>
            </div>
          </div>

          <div className="pay-steps">
            <div className="pay-step is-done">
              <span className="pay-step-dot">✓</span>
              <span>
                Demande créée — <b>{money(pendingPayment.amount)} FCFA</b>
              </span>
            </div>
            <div
              className={`pay-step ${
                pendingPayment.status === 'pending'
                  ? 'is-current'
                  : pendingPayment.status === 'approved'
                    ? 'is-done'
                    : ''
              }`}
            >
              <span className="pay-step-dot">{pendingPayment.status === 'pending' ? '2' : '✓'}</span>
              <span>
                Validation sur votre téléphone <b>({METHOD_LABELS[pendingPayment.method] || 'mobile money'})</b>
              </span>
            </div>
            <div className={`pay-step ${pendingPayment.status === 'approved' ? 'is-done' : ''}`}>
              <span className="pay-step-dot">{pendingPayment.status === 'approved' ? '✓' : '3'}</span>
              <span>
                Solde crédité — <b>{fcfa((wallet?.balance || 0) + (pendingPayment.status === 'approved' ? 0 : pendingPayment.amount))}</b>
              </span>
            </div>
          </div>

          <p className="list-sub" style={{ marginBottom: 12 }}>
            {pendingPayment.message}
          </p>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button
              variant="cyan"
              size="sm"
              loading={syncing === `p${pendingPayment.depositId}`}
              icon={<RefreshCw size={13} />}
              onClick={() => {
                if (!pendingPayment.depositId) {
                  push('Cette recharge attend la validation d’un administrateur.', 'info');
                  return;
                }
                setSyncing(`p${pendingPayment.depositId}`);
                void pollDeposit(pendingPayment.depositId).finally(() => setSyncing(null));
              }}
            >
              Vérifier maintenant
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setPendingPayment(null)}>
              Masquer
            </Button>
          </div>

          <p className="list-sub" style={{ marginTop: 10, marginBottom: 0, fontSize: 11 }}>
            Le suivi se fait automatiquement ici, sans quitter la plateforme. Aucun paiement réel n’est encaissé sans
            prestataire autorisé : en sandbox, les montants sont des crédits de test traçables.
          </p>
        </div>
      )}

      <section className="wallet-balance-card" aria-labelledby="wallet-balance-title">
        <div className="wallet-balance-head">
          <span className="wallet-balance-label" id="wallet-balance-title">
            Solde disponible
          </span>
          <span className="wallet-balance-icon" aria-hidden="true">
            <WalletIcon size={21} />
          </span>
        </div>
        <div className="wallet-balance-amount">
          {money(wallet?.balance ?? 0)}
          <span className="wallet-balance-currency">FCFA</span>
        </div>
        <div className="wallet-balance-foot">
          <span className="wallet-chip">
            <BatteryCharging size={13} /> Énergie {wallet?.energy ?? 0}
          </span>
          <span className="wallet-chip">
            <ShieldCheck size={13} /> Mouvements vérifiés côté serveur
          </span>
        </div>
      </section>

      <div className="wallet-stat-grid">
        <article className="wallet-stat-card">
          <span className="wallet-stat-icon" aria-hidden="true">
            <ArrowDownToLine size={16} />
          </span>
          <span className="wallet-stat-label">Total rechargé</span>
          <b className="wallet-stat-value">{fcfa(wallet?.totalDeposited)}</b>
        </article>
        <article className="wallet-stat-card">
          <span className="wallet-stat-icon" aria-hidden="true">
            <ArrowUpFromLine size={16} />
          </span>
          <span className="wallet-stat-label">Total retiré</span>
          <b className="wallet-stat-value">{fcfa(wallet?.totalWithdrawn)}</b>
        </article>
        <article className="wallet-stat-card">
          <span className="wallet-stat-icon" aria-hidden="true">
            <TrendingUp size={16} />
          </span>
          <span className="wallet-stat-label">Revenus du jour</span>
          <b className="wallet-stat-value">{fcfa(wallet?.todayEarnings)}</b>
        </article>
        <article className="wallet-stat-card">
          <span className="wallet-stat-icon" aria-hidden="true">
            <Coins size={16} />
          </span>
          <span className="wallet-stat-label">Revenus cumulés</span>
          <b className="wallet-stat-value">{fcfa(wallet?.totalEarnings)}</b>
        </article>
      </div>

      <div className="wallet-actions">
        <button type="button" className="btn btn-cyan wallet-action-btn" onClick={() => setDepositOpen(true)}>
          <ArrowDownToLine size={16} /> RECHARGER
        </button>
        <button type="button" className="btn btn-orange wallet-action-btn" onClick={() => setWithdrawOpen(true)}>
          <ArrowUpFromLine size={16} /> RETRAIT
        </button>
      </div>

      <div className="stat-grid">
        <StatCard label="Recharges validées" value={String(data?.deposits.filter((item) => item.status === 'approved').length || 0)} sub={`${data?.deposits.length || 0} demande(s)`} icon={<ArrowDownToLine size={13} />} />
        <StatCard label="Retraits payés" value={String(data?.withdrawals.filter((item) => item.status === 'paid').length || 0)} sub={`${data?.withdrawals.length || 0} demande(s)`} icon={<ArrowUpFromLine size={13} />} />
        <StatCard label="Entrées enregistrées" value={fcfa(totalIn)} sub="Toutes sources confondues" icon={<Landmark size={13} />} />
        <StatCard label="Moyens de paiement" value="2" sub="Orange Money · Moov Money" icon={<CreditCard size={13} />} />
      </div>

      <Notice>
        Les recharges et retraits sont <b>enregistrés en attente de validation</b> par un administrateur. Aucun paiement
        réel n'est encaissé ni versé tant qu'un service de paiement autorisé n'est pas intégré : les soldes sont des
        crédits de démonstration traçables.
      </Notice>

      <Card
        title="Historique"
        icon={<Landmark size={15} />}
        action={
          <div className="chips" style={{ marginBottom: 0 }}>
            <button type="button" className={`chip ${tab === 'deposits' ? 'chip-active' : ''}`} onClick={() => setTab('deposits')}>
              Recharges
            </button>
            <button type="button" className={`chip ${tab === 'withdrawals' ? 'chip-active' : ''}`} onClick={() => setTab('withdrawals')}>
              Retraits
            </button>
            <button type="button" className={`chip ${tab === 'funds' ? 'chip-active' : ''}`} onClick={() => setTab('funds')}>
              Fonds
            </button>
          </div>
        }
      >
        {tab === 'deposits' &&
          (data && data.deposits.length > 0 ? (
            <div className="list">
              {data.deposits.map((deposit) => (
                <div key={deposit.id} className="list-row">
                  <div className="list-icon">
                    <ArrowDownToLine size={15} />
                  </div>
                  <div className="list-main">
                    <div className="list-title">
                      {fcfa(deposit.amount)} <Badge tone={deposit.status === 'approved' ? 'success' : deposit.status === 'rejected' ? 'danger' : 'orange'}>{STATUS_LABELS[deposit.status] || deposit.status}</Badge>
                    </div>
                    <div className="list-sub">
                      {METHOD_LABELS[deposit.method] || deposit.method} · {deposit.phone} · {formatDate(deposit.createdAt)}
                    </div>
                    <div className="list-sub">Réf. {deposit.reference}{deposit.note ? ` · ${deposit.note}` : ''}</div>
                    {deposit.status === 'pending' && deposit.provider === 'alphapay' && (
                      <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <Button
                          variant="ghost"
                          size="sm"
                          loading={syncing === `d${deposit.id}`}
                          icon={<RefreshCw size={13} />}
                          onClick={() => void syncPayment('deposit', deposit.id)}
                        >
                          Vérifier le paiement
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Empty icon={<ArrowDownToLine size={20} />} title="Aucune recharge" text="Votre première recharge apparaîtra ici." />
          ))}

        {tab === 'withdrawals' &&
          (data && data.withdrawals.length > 0 ? (
            <div className="list">
              {data.withdrawals.map((withdrawal) => (
                <div key={withdrawal.id} className="list-row">
                  <div className="list-icon">
                    <ArrowUpFromLine size={15} />
                  </div>
                  <div className="list-main">
                    <div className="list-title">
                      {fcfa(withdrawal.amount)}{' '}
                      <Badge tone={withdrawal.status === 'paid' ? 'success' : withdrawal.status === 'rejected' ? 'danger' : 'orange'}>
                        {STATUS_LABELS[withdrawal.status] || withdrawal.status}
                      </Badge>
                    </div>
                    <div className="list-sub">
                      {withdrawal.holderName} · {METHOD_LABELS[withdrawal.method] || withdrawal.method} · {withdrawal.accountNumber}
                    </div>
                    <div className="list-sub">
                      {formatDate(withdrawal.createdAt)} · Réf. {withdrawal.reference}
                    </div>
                    {withdrawal.status === 'pending' && withdrawal.provider === 'alphapay' && (
                      <div style={{ marginTop: 8 }}>
                        <Button
                          variant="ghost"
                          size="sm"
                          loading={syncing === `w${withdrawal.id}`}
                          icon={<RefreshCw size={13} />}
                          onClick={() => void syncPayment('withdrawal', withdrawal.id)}
                        >
                          Vérifier le paiement
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Empty icon={<ArrowUpFromLine size={20} />} title="Aucun retrait" text="Vos demandes de retrait apparaîtront ici." />
          ))}

        {tab === 'funds' &&
          (transactions.length > 0 ? (
            <div className="list">
              {transactions.map((transaction) => (
                <div key={transaction.id} className="list-row">
                  <div className="list-icon">
                    <Building2 size={15} />
                  </div>
                  <div className="list-main">
                    <div className="list-title">
                      {TRANSACTION_LABELS[transaction.type] || transaction.type}{' '}
                      {transaction.simulated && <Badge tone="orange">Simulé</Badge>}
                    </div>
                    <div className="list-sub">
                      {formatDate(transaction.createdAt)} · {transaction.description}
                    </div>
                    <div className="list-sub">Réf. {transaction.reference}</div>
                  </div>
                  <div className={`list-amount ${transaction.amount >= 0 ? 'amount-pos' : 'amount-neg'}`}>
                    {signedFcfa(transaction.amount)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Empty icon={<Landmark size={20} />} title="Aucun mouvement" text="Les mouvements de fonds s'afficheront ici." />
          ))}
      </Card>

      <Modal
        open={depositOpen}
        title="Recharger le portefeuille"
        onClose={() => (busy ? undefined : closeModals())}
        footer={
          <>
            <Button variant="ghost" onClick={closeModals} disabled={busy}>
              Annuler
            </Button>
            <Button variant="cyan" onClick={() => void submitDeposit()} loading={busy} icon={<CheckCircle2 size={15} />}>
              Confirmer la recharge
            </Button>
          </>
        }
      >
        <div className="form-grid">
          <Field label="Montant à recharger (FCFA)" hint="Montant minimum 500 FCFA.">
            <Input
              type="number"
              min={500}
              step={100}
              inputMode="numeric"
              placeholder="5000"
              value={depositForm.amount}
              onChange={(event) => setDepositForm({ ...depositForm, amount: event.target.value })}
            />
          </Field>
          <Field label="Mode de paiement">
            <Select value={depositForm.method} onChange={(event) => setDepositForm({ ...depositForm, method: event.target.value })}>
              {METHODS.map((method) => (
                <option key={method} value={method}>
                  {METHOD_LABELS[method]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Numéro de paiement" hint="Le numéro depuis lequel le transfert serait effectué.">
            <Input
              type="tel"
              inputMode="numeric"
              placeholder="Ex. 70 12 34 56"
              value={depositForm.phone}
              onChange={(event) => setDepositForm({ ...depositForm, phone: event.target.value })}
            />
          </Field>
          <Notice>
            La demande est créée au statut <b>en attente</b>. Aucun débit automatique : un administrateur valide la
            recharge, puis le solde est crédité. Montant total après validation :{' '}
            <b>{fcfa((wallet?.balance || 0) + Number(depositForm.amount || 0))}</b>.
          </Notice>
        </div>
      </Modal>

      <Modal
        open={withdrawOpen}
        title="Demander un retrait"
        onClose={() => (busy ? undefined : closeModals())}
        footer={
          <>
            <Button variant="ghost" onClick={closeModals} disabled={busy}>
              Annuler
            </Button>
            <Button variant="orange" onClick={() => void submitWithdraw()} loading={busy} icon={<CheckCircle2 size={15} />}>
              Confirmer la demande
            </Button>
          </>
        }
      >
        <div className="form-grid">
          <Field label="Montant à retirer (FCFA)" hint={`Solde disponible : ${money(wallet?.balance)} FCFA`}>
            <Input
              type="number"
              min={1000}
              step={100}
              inputMode="numeric"
              placeholder="1000"
              value={withdrawForm.amount}
              onChange={(event) => setWithdrawForm({ ...withdrawForm, amount: event.target.value })}
            />
          </Field>
          <Field label="Nom du titulaire">
            <Input
              placeholder="Nom complet du bénéficiaire"
              value={withdrawForm.holderName}
              onChange={(event) => setWithdrawForm({ ...withdrawForm, holderName: event.target.value })}
            />
          </Field>
          <Field label="Mode de retrait">
            <Select value={withdrawForm.method} onChange={(event) => setWithdrawForm({ ...withdrawForm, method: event.target.value })}>
              {METHODS.map((method) => (
                <option key={method} value={method}>
                  {METHOD_LABELS[method]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Numéro de compte / portefeuille mobile">
            <Input
              inputMode="numeric"
              placeholder="Ex. 70 12 34 56"
              value={withdrawForm.accountNumber}
              onChange={(event) => setWithdrawForm({ ...withdrawForm, accountNumber: event.target.value })}
            />
          </Field>
          <Field label="Numéro de téléphone associé">
            <Input
              type="tel"
              inputMode="numeric"
              placeholder="Ex. 70 12 34 56"
              value={withdrawForm.phone}
              onChange={(event) => setWithdrawForm({ ...withdrawForm, phone: event.target.value })}
            />
          </Field>
          <Notice>
            Le montant est <b>réservé sur votre solde</b> dès la demande, puis payé ou remboursé par un administrateur.
            Aucun virement réel n'est exécuté sans prestataire de paiement autorisé.
          </Notice>
        </div>
      </Modal>
    </div>
  );
}
