import { href } from '../lib/router';

export function Logo({ variant = 'dark' }: { variant?: 'dark' | 'light' }) {
  return (
    <a className={`logo logo--${variant}`} href={href('/')} aria-label="SMG — accueil">
      <span className="logo__mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none">
          <circle cx="16" cy="16" r="6.5" fill="currentColor" />
          <g stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M16 1.5v4M16 26.5v4M1.5 16h4M26.5 16h4" />
            <path d="M5.9 5.9l2.8 2.8M23.3 23.3l2.8 2.8M26.1 5.9l-2.8 2.8M8.7 23.3l-2.8 2.8" />
          </g>
        </svg>
      </span>
      <span className="logo__text">
        <strong>SMG</strong>
        <small>Équipements solaires</small>
      </span>
    </a>
  );
}
