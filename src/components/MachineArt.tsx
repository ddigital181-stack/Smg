import { useId } from 'react';

/**
 * Visuels produits des machines — illustrations SVG vectorielles.
 * Chaque gamme (V0 → V6) a son propre matériel : puce, baie, empilement,
 * base de données, grappes de nœuds, radar, cœur orbital.
 * Rendu net à toutes les tailles, aucune image externe à charger.
 */

const VARIANTS = ['cpu', 'server', 'layers', 'database', 'boxes', 'radar', 'orbit'] as const;
export type MachineVariant = (typeof VARIANTS)[number];

export default function MachineArt({
  variant,
  accent = '#00D9F5',
  className = '',
}: {
  variant?: string | null;
  accent?: string | null;
  className?: string;
}) {
  const key = useId().replace(/:/g, '');
  const color = accent || '#00D9F5';
  const shape = (VARIANTS as readonly string[]).includes(variant || '')
    ? (variant as MachineVariant)
    : 'cpu';

  const g = (name: string) => `${name}-${key}`;

  return (
    <svg
      className={`machine-art ${className}`.trim()}
      viewBox="0 0 320 190"
      role="img"
      aria-label={`Illustration machine ${shape}`}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={g('panel')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0d2547" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#071b34" stopOpacity="0.98" />
          <stop offset="100%" stopColor="#040f1f" stopOpacity="1" />
        </linearGradient>
        <linearGradient id={g('metal')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1c3d63" />
          <stop offset="45%" stopColor="#0c2138" />
          <stop offset="100%" stopColor="#061428" />
        </linearGradient>
        <linearGradient id={g('edge')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={color} stopOpacity="0" />
          <stop offset="50%" stopColor={color} stopOpacity="0.95" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
        <radialGradient id={g('halo')} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={color} stopOpacity="0.55" />
          <stop offset="60%" stopColor={color} stopOpacity="0.12" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </radialGradient>
        <pattern id={g('grid')} width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M16 0H0V16" fill="none" stroke={color} strokeOpacity="0.16" strokeWidth="0.7" />
        </pattern>
        <filter id={g('blur')} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>

      <rect width="320" height="190" fill={`url(#${g('panel')})`} />
      <rect width="320" height="190" fill={`url(#${g('grid')})`} opacity="0.55" />
      <ellipse cx="160" cy="104" rx="118" ry="62" fill={`url(#${g('halo')})`} />
      <rect x="0" y="0" width="320" height="1.4" fill={`url(#${g('edge')})`} opacity="0.9" />

      {/* socle lumineux */}
      <ellipse cx="160" cy="156" rx="86" ry="12" fill={color} opacity="0.16" filter={`url(#${g('blur')})`} />
      <ellipse cx="160" cy="154" rx="62" ry="7" fill="none" stroke={color} strokeOpacity="0.5" strokeWidth="1" />

      {shape === 'cpu' && <Chip color={color} metal={`url(#${g('metal')})`} />}
      {shape === 'server' && <Rack color={color} metal={`url(#${g('metal')})`} />}
      {shape === 'layers' && <Layers color={color} metal={`url(#${g('metal')})`} />}
      {shape === 'database' && <Database color={color} metal={`url(#${g('metal')})`} />}
      {shape === 'boxes' && <Boxes color={color} metal={`url(#${g('metal')})`} />}
      {shape === 'radar' && <Radar color={color} metal={`url(#${g('metal')})`} />}
      {shape === 'orbit' && <Orbit color={color} metal={`url(#${g('metal')})`} />}
    </svg>
  );
}

type ArtProps = { color: string; metal: string };

function Chip({ color, metal }: ArtProps) {
  return (
    <g transform="translate(160 96) rotate(-7)">
      <rect x="-46" y="-46" width="92" height="92" rx="12" fill={metal} stroke={color} strokeOpacity="0.75" strokeWidth="1.4" />
      <rect x="-32" y="-32" width="64" height="64" rx="7" fill="#05121f" stroke={color} strokeOpacity="0.35" />
      <rect x="-16" y="-16" width="32" height="32" rx="5" fill={color} opacity="0.85" />
      <rect x="-16" y="-16" width="32" height="32" rx="5" fill="none" stroke="#eafcff" strokeOpacity="0.7" />
      {[-30, -18, -6, 6, 18, 30].map((offset) => (
        <g key={offset}>
          <rect x={offset - 2} y="-56" width="4" height="10" rx="1.4" fill={color} opacity="0.8" />
          <rect x={offset - 2} y="46" width="4" height="10" rx="1.4" fill={color} opacity="0.8" />
          <rect x="-56" y={offset - 2} width="10" height="4" rx="1.4" fill={color} opacity="0.6" />
          <rect x="46" y={offset - 2} width="10" height="4" rx="1.4" fill={color} opacity="0.6" />
        </g>
      ))}
    </g>
  );
}

function Rack({ color, metal }: ArtProps) {
  return (
    <g transform="translate(160 96)">
      <rect x="-52" y="-56" width="104" height="112" rx="10" fill={metal} stroke={color} strokeOpacity="0.7" strokeWidth="1.4" />
      {[-40, -18, 4, 26].map((y, index) => (
        <g key={y}>
          <rect x="-42" y={y} width="84" height="16" rx="4" fill="#04101d" stroke={color} strokeOpacity="0.3" />
          <rect x="-36" y={y + 5} width={44 - index * 6} height="6" rx="3" fill={color} opacity={0.75 - index * 0.12} />
          <circle cx="34" cy={y + 8} r="2.6" fill={index % 2 ? '#00E5A0' : color} />
        </g>
      ))}
      <rect x="-52" y="-56" width="104" height="112" rx="10" fill="none" stroke={color} strokeOpacity="0.25" />
    </g>
  );
}

function Layers({ color, metal }: ArtProps) {
  return (
    <g transform="translate(160 98)">
      {[26, 6, -14].map((y, index) => (
        <g key={y} opacity={1 - index * 0.12}>
          <path
            d={`M-64 ${y} L0 ${y - 26} L64 ${y} L0 ${y + 26} Z`}
            fill={metal}
            stroke={color}
            strokeOpacity={0.65}
            strokeWidth="1.2"
          />
          <path d={`M-64 ${y} L0 ${y + 26} L64 ${y}`} fill="none" stroke={color} strokeOpacity="0.35" />
        </g>
      ))}
      <circle cx="0" cy="-4" r="9" fill={color} opacity="0.9" />
      <circle cx="0" cy="-4" r="16" fill="none" stroke={color} strokeOpacity="0.45" />
    </g>
  );
}

function Database({ color, metal }: ArtProps) {
  return (
    <g transform="translate(160 98)">
      {[-34, -6, 22].map((y, index) => (
        <g key={y}>
          <path
            d={`M-46 ${y} a46 14 0 0 0 92 0 v-14 a46 14 0 0 1 -92 0 Z`}
            fill={metal}
            stroke={color}
            strokeOpacity={0.6}
            strokeWidth="1.1"
          />
          <ellipse cx="0" cy={y - 14} rx="46" ry="14" fill="#061527" stroke={color} strokeOpacity="0.55" />
          <ellipse cx="0" cy={y - 14} rx="24" ry="7" fill="none" stroke={color} strokeOpacity={0.35} />
          <circle cx={index * 6 - 6} cy={y - 14} r="2.4" fill={color} />
        </g>
      ))}
    </g>
  );
}

function Boxes({ color, metal }: ArtProps) {
  const cube = (x: number, y: number, size: number, opacity: number) => (
    <g key={`${x}-${y}`} opacity={opacity}>
      <path d={`M${x} ${y} l${size} -${size * 0.5} l${size} ${size * 0.5} l-${size} ${size * 0.5} Z`} fill={metal} stroke={color} strokeOpacity="0.65" />
      <path d={`M${x} ${y} l0 ${size} l${size} ${size * 0.5} l0 -${size} Z`} fill="#071a2e" stroke={color} strokeOpacity="0.4" />
      <path d={`M${x + size} ${y + size * 0.5} l${size} -${size * 0.5} l0 ${size} l-${size} ${size * 0.5} Z`} fill="#04101d" stroke={color} strokeOpacity="0.4" />
    </g>
  );
  return (
    <g transform="translate(96 74)">
      {cube(0, 0, 30, 0.7)}
      {cube(34, 16, 30, 0.85)}
      {cube(66, -6, 34, 1)}
      {cube(30, -22, 26, 0.55)}
    </g>
  );
}

function Radar({ color, metal }: ArtProps) {
  return (
    <g transform="translate(160 96)">
      <circle r="58" fill={metal} stroke={color} strokeOpacity="0.5" />
      {[18, 32, 46, 58].map((r) => (
        <circle key={r} r={r} fill="none" stroke={color} strokeOpacity={0.28} />
      ))}
      <path d="M0 0 L58 0 A58 58 0 0 1 29 50 Z" fill={color} opacity="0.28" />
      <path d="M0 0 L58 0" stroke={color} strokeWidth="1.6" />
      <circle cx="-22" cy="18" r="3.4" fill={color} />
      <circle cx="26" cy="-26" r="2.6" fill="#00E5A0" />
      <circle cx="12" cy="34" r="2.2" fill="#FF9B16" />
      <circle r="5" fill={color} />
    </g>
  );
}

function Orbit({ color, metal }: ArtProps) {
  return (
    <g transform="translate(160 96)">
      <circle r="34" fill={metal} stroke={color} strokeOpacity="0.7" strokeWidth="1.4" />
      <circle r="22" fill={color} opacity="0.22" />
      <circle r="9" fill={color} />
      <ellipse rx="74" ry="26" fill="none" stroke={color} strokeOpacity="0.55" transform="rotate(-18)" />
      <ellipse rx="60" ry="20" fill="none" stroke={color} strokeOpacity="0.32" transform="rotate(26)" />
      <circle cx="70" cy="-12" r="4" fill="#eafcff" />
      <circle cx="-46" cy="26" r="3" fill={color} />
    </g>
  );
}
