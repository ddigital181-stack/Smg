import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { Logo } from './Logo';
import { DEMO_NOTE } from '../lib/auth';

type Props = {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
};

export function AuthShell({ title, subtitle, children, footer }: Props) {
  return (
    <section className="auth">
      <div className="container auth__inner">
        <aside className="auth__aside">
          <Logo variant="light" />
          <h2>Votre espace client SMG</h2>
          <p>
            Suivez vos demandes de devis, retrouvez vos coordonnées et parrainez de nouveaux
            clients depuis un même espace.
          </p>
          <ul>
            <li>
              <Check size={16} aria-hidden="true" />
              Historique de vos demandes de devis
            </li>
            <li>
              <Check size={16} aria-hidden="true" />
              Coordonnées et préférences de compte
            </li>
            <li>
              <Check size={16} aria-hidden="true" />
              Programme de parrainage
            </li>
          </ul>
          <p className="auth__note">{DEMO_NOTE}</p>
        </aside>

        <div className="auth__card">
          <h1>{title}</h1>
          <p className="auth__subtitle">{subtitle}</p>
          {children}
          <div className="auth__footer">{footer}</div>
        </div>
      </div>
    </section>
  );
}
