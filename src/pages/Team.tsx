import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Copy, Crown, Layers, Link2, Share2, Users } from 'lucide-react';
import { Badge, Button, Card, Empty, Notice, Spinner, StatCard } from '../components/ui';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { api, errorMessage } from '../lib/api';
import { fcfa, formatDate, initials } from '../lib/format';
import type { TeamMember, TeamOverview } from '../lib/types';

function useTeam() {
  const { user } = useAuth();
  const [data, setData] = useState<TeamOverview | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api
      .get<TeamOverview>('/api/team')
      .then(setData)
      .catch((err) => setError(errorMessage(err)));
  }, []);
  const link = data && user ? `${window.location.origin}/inscription?ref=${data.referralCode}` : '';
  return { data, error, link };
}

function MemberList({ members }: { members: TeamMember[] }) {
  if (members.length === 0) {
    return <Empty icon={<Users size={20} />} title="Aucun membre" text="Invitez votre réseau avec votre lien de parrainage." />;
  }
  return (
    <div className="list">
      {members.map((member) => (
        <div key={member.publicId + member.level} className="list-row">
          <div className="avatar avatar-sm">{initials(member.fullName)}</div>
          <div className="list-main">
            <div className="list-title">
              {member.fullName} <Badge tone="cyan">Niveau {member.levelLabel}</Badge>
            </div>
            <div className="list-sub">
              {member.publicId} · VIP {member.vipLevel} · inscrit le {formatDate(member.joinedAt, false)}
            </div>
          </div>
          <div className="list-amount">{fcfa(member.totalInvested)}</div>
        </div>
      ))}
    </div>
  );
}

export default function TeamPage() {
  const { data, error, link } = useTeam();
  const { push } = useToast();
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      push('Lien de parrainage copié.', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      push('Copie impossible — copiez le lien manuellement.', 'error');
    }
  }

  if (error) return <Notice>{error}</Notice>;
  if (!data) return <Spinner label="Chargement de l'équipe…" />;

  const levels = data.levels || [];

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="page-title">Équipe & parrainage</h1>
          <p className="page-sub">Quatre niveaux de commissions calculées côté serveur à chaque achat de votre réseau.</p>
        </div>
      </div>

      <div className="stat-grid">
        <StatCard label="Membres totaux" value={String(data.stats.totalMembers)} icon={<Users size={13} />} sub="Tous niveaux" />
        <StatCard label="Membres VIP" value={String(data.stats.vipMembers)} icon={<Crown size={13} />} sub="Actifs" />
        <StatCard label="Revenus d'équipe" value={fcfa(data.stats.teamEarnings)} icon={<Layers size={13} />} sub="Commissions simulées" />
        <StatCard label="Code parrain" value={data.referralCode} icon={<Link2 size={13} />} sub="Partageable" />
      </div>

      <Card title="Mon lien de parrainage" icon={<Share2 size={15} />}>
        <div className="link-pill">{link}</div>
        <div className="row" style={{ marginTop: 10 }}>
          <Button variant="cyan" size="sm" onClick={() => void copy()} icon={<Copy size={14} />}>
            {copied ? 'Lien copié' : 'Copier le lien'}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => push('Partagez le lien par WhatsApp, SMS ou réseaux sociaux.', 'info')}>
            Comment partager ?
          </Button>
        </div>
      </Card>

      <div className="grid-2">
        <Card title="Taille des niveaux" icon={<Layers size={15} />} hint="A = direct, B/C/D = indirects">
          <div className="list">
            {levels.map((level) => (
              <Link key={level.level} to={`/equipe/niveau/${level.level}`} className="list-row list-row-link">
                <div className="list-icon">N{level.level}</div>
                <div className="list-main">
                  <div className="list-title">Niveau {level.label}</div>
                  <div className="list-sub">
                    {level.count} membre(s) · {level.vipCount} VIP · commission {Math.round(level.rate * 100)}%
                  </div>
                </div>
                <div className="list-amount amount-pos">{fcfa(level.earnings)}</div>
              </Link>
            ))}
          </div>
        </Card>

        <Card title="Mes filleuls" icon={<Users size={15} />} hint="Membres de niveau A et plus">
          <MemberList members={(data.members || []).slice(0, 12)} />
          {data.members && data.members.length > 12 && (
            <Link to="/equipe/niveau/1" className="btn btn-ghost btn-sm" style={{ marginTop: 10 }}>
              Voir tous les membres
            </Link>
          )}
        </Card>
      </div>

      <Notice tone="info">
        Les commissions de parrainage sont des <b>crédits simulés</b> versés sur votre portefeuille de démonstration. Aucun
        paiement réel n'est effectué.
      </Notice>
    </div>
  );
}

export function TeamLevelPage() {
  const { level = '1' } = useParams();
  const [members, setMembers] = useState<TeamMember[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setMembers(null);
    api
      .get<{ level: number; members: TeamMember[] }>(`/api/team/level/${level}`)
      .then((data) => setMembers(data.members))
      .catch((err) => setError(errorMessage(err)));
  }, [level]);

  const labels: Record<string, string> = { '1': 'A', '2': 'B', '3': 'C', '4': 'D' };

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <Link to="/equipe" className="btn btn-ghost btn-sm">
            <ArrowLeft size={14} /> Équipe
          </Link>
          <h1 className="page-title" style={{ marginTop: 8 }}>
            Niveau {labels[level] || level}
          </h1>
          <p className="page-sub">Membres rattachés à ce niveau de votre réseau.</p>
        </div>
      </div>

      {error && <Notice>{error}</Notice>}

      <Card title="Membres" icon={<Users size={15} />}>
        {members === null ? <Spinner /> : <MemberList members={members} />}
      </Card>
    </div>
  );
}
