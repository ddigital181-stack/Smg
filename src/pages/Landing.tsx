import { Link } from 'react-router-dom';
import { ArrowRight, Cpu, Layers, ShieldCheck, Sparkles, Wallet } from 'lucide-react';
import { Notice } from '../components/ui';

const FEATURES = [
  {
    icon: <Cpu size={19} />,
    title: 'Machines virtuelles',
    text: 'Sept gammes V0 à V6, revenus quotidiens simulés et cycles suivis heure par heure.',
  },
  {
    icon: <Wallet size={19} />,
    title: 'Portefeuille numérique',
    text: 'Solde, recharges, retraits Orange Money et Moov Money, historique complet et traçable.',
  },
  {
    icon: <Layers size={19} />,
    title: 'Équipe sur 4 niveaux',
    text: 'Parrainage A/B/C/D avec commissions calculées côté serveur à chaque achat.',
  },
  {
    icon: <ShieldCheck size={19} />,
    title: 'Sécurité serveur',
    text: 'Sessions httpOnly, mots de passe scrypt, données strictement cloisonnées par compte.',
  },
];

export default function Landing() {
  return (
    <div className="landing">
      <div className="row" style={{ justifyContent: 'space-between', width: '100%' }}>
        <div className="brand" style={{ border: 'none', padding: 0 }}>
          <div className="brand-mark">S</div>
          <div>
            <div className="brand-name">SMG</div>
            <div className="brand-sub">Plateforme VIP</div>
          </div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <Link to="/connexion" className="btn btn-ghost btn-sm">
            Connexion
          </Link>
          <Link to="/inscription" className="btn btn-cyan btn-sm">
            Créer un compte
          </Link>
        </div>
      </div>

      <div className="stack" style={{ gap: 14 }}>
        <span className="badge badge-cyan" style={{ width: 'fit-content' }}>
          <Sparkles size={12} /> Écosystème technologique premium
        </span>
        <h1 className="landing-title">
          Gérez vos <span>machines virtuelles</span>, votre portefeuille et votre équipe depuis une seule interface.
        </h1>
        <p className="landing-sub">
          SMG réunit un tableau de bord temps réel, une boutique de machines, un portefeuille numérique et un système de
          parrainage à quatre niveaux. Conçu pour le mobile, pensé pour le desktop.
        </p>
        <div className="row">
          <Link to="/inscription" className="btn btn-cyan">
            Commencer maintenant <ArrowRight size={16} />
          </Link>
          <Link to="/connexion" className="btn btn-ghost">
            J'ai déjà un compte
          </Link>
        </div>
      </div>

      <div className="feature-grid">
        {FEATURES.map((feature) => (
          <div key={feature.title} className="feature">
            {feature.icon}
            <b>{feature.title}</b>
            <p>{feature.text}</p>
          </div>
        ))}
      </div>

      <Notice>
        Les rendements, revenus et achats de machines sont des <b>simulations</b> clairement identifiées. Aucun paiement
        réel n'est encaissé : les recharges et retraits sont enregistrés en attente de validation par un administrateur, en
        attendant un service de paiement autorisé et vérifiable.
      </Notice>
    </div>
  );
}
