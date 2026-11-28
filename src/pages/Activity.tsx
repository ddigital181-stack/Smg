import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Filter, RefreshCw, TrendingUp } from 'lucide-react';
import { Badge, Button, Card, Empty, Input, Notice, Spinner } from '../components/ui';
import { api, errorMessage } from '../lib/api';
import { CATEGORY_LABELS, fcfa, formatDate, signedFcfa, TRANSACTION_LABELS } from '../lib/format';
import type { ActivityItem, ChartPoint, Transaction } from '../lib/types';

const FILTERS = ['all', 'purchase', 'machine', 'earning', 'deposit', 'withdrawal', 'bonus', 'referral'];

export default function ActivityPage() {
  const [category, setCategory] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [chart, setChart] = useState<ChartPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ category });
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const data = await api.get<{ items: ActivityItem[]; transactions: Transaction[]; chart: ChartPoint[] }>(
        `/api/activities?${params.toString()}`,
      );
      setItems(data.items);
      setTransactions(data.transactions);
      setChart(data.chart);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [category, from, to]);

  useEffect(() => {
    void load();
  }, [load]);

  const maxChart = Math.max(...chart.map((point) => point.amount), 1);

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="page-title">Activités</h1>
          <p className="page-sub">Historique complet de vos opérations, filtrable par catégorie et par date.</p>
        </div>
        <Button variant="ghost" size="sm" icon={<RefreshCw size={14} />} onClick={() => void load()}>
          Actualiser
        </Button>
      </div>

      <Card title="Filtres" icon={<Filter size={15} />}>
        <div className="chips">
          {FILTERS.map((value) => (
            <button
              key={value}
              type="button"
              className={`chip ${category === value ? 'chip-active' : ''}`}
              onClick={() => setCategory(value)}
            >
              {CATEGORY_LABELS[value] || value}
            </button>
          ))}
        </div>
        <div className="date-row">
          <label className="field" style={{ margin: 0 }}>
            <span>Du</span>
            <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          </label>
          <label className="field" style={{ margin: 0 }}>
            <span>Au</span>
            <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
          </label>
          <Button
            variant="ghost"
            icon={<CalendarDays size={15} />}
            onClick={() => {
              setFrom('');
              setTo('');
              setCategory('all');
            }}
          >
            Réinitialiser
          </Button>
        </div>
      </Card>

      {error && <Notice>{error}</Notice>}

      <Card title="Revenus des 7 derniers jours" icon={<TrendingUp size={15} />}>
        <div className="chart">
          {chart.map((point) => (
            <div key={point.key} className="chart-bar" title={`${point.label} : ${fcfa(point.amount)}`}>
              <div className="chart-fill" style={{ height: `${Math.max(4, (point.amount / maxChart) * 100)}%` }} />
              <span className="chart-label">{point.label}</span>
            </div>
          ))}
        </div>
      </Card>

      {loading ? (
        <Spinner />
      ) : (
        <div className="grid-2">
          <Card title="Historique des opérations" icon={<TrendingUp size={15} />}>
            {items.length === 0 ? (
              <Empty icon={<TrendingUp size={20} />} title="Aucune activité" text="Aucune opération sur cette période." />
            ) : (
              <div className="list">
                {items.map((item) => (
                  <div key={item.id} className="list-row">
                    <div className="list-icon">
                      <TrendingUp size={15} />
                    </div>
                    <div className="list-main">
                      <div className="list-title">
                        {item.title} {item.simulated && <Badge tone="orange">Simulé</Badge>}
                      </div>
                      <div className="list-sub">
                        {formatDate(item.createdAt)} · {item.description}
                      </div>
                    </div>
                    <div className={`list-amount ${item.amount >= 0 ? 'amount-pos' : 'amount-neg'}`}>
                      {signedFcfa(item.amount)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card title="Transactions" icon={<TrendingUp size={15} />} hint="Mouvements financiers enregistrés côté serveur">
            {transactions.length === 0 ? (
              <Empty icon={<TrendingUp size={20} />} title="Aucune transaction" />
            ) : (
              <div className="list">
                {transactions.map((transaction) => (
                  <div key={transaction.id} className="list-row">
                    <div className="list-icon">{TRANSACTION_LABELS[transaction.type]?.[0] || 'T'}</div>
                    <div className="list-main">
                      <div className="list-title">
                        {TRANSACTION_LABELS[transaction.type] || transaction.type}
                        {transaction.simulated && <Badge tone="orange">Simulé</Badge>}
                      </div>
                      <div className="list-sub">
                        {formatDate(transaction.createdAt)} · {transaction.reference}
                      </div>
                    </div>
                    <div className={`list-amount ${transaction.amount >= 0 ? 'amount-pos' : 'amount-neg'}`}>
                      {signedFcfa(transaction.amount)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
