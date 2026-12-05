import { useId } from 'react';

/**
 * Rendus 3D des machines virtuelles.
 *
 * Chaque gamme possède sa propre scène : puce gravée, carte graphique simple,
 * carte graphique double ventilateur, baie 2U, baie GPU 4U, grappe de nœuds et
 * cœur quantique orbital. Le rendu repose sur une vraie projection isométrique
 * (les volumes sont construits en 3D puis projetés), avec faces ombrées
 * différenciées, lumière de contour, reflets au sol et néons d'accent.
 *
 * Aucune image externe : net à toutes les tailles, y compris écrans denses.
 */

const VARIANTS = ['cpu', 'server', 'layers', 'database', 'boxes', 'radar', 'orbit'] as const;
export type MachineVariant = (typeof VARIANTS)[number];

const COS = 0.8660254;
const SIN = 0.5;

type P3 = [number, number, number];
type Tone = 'metal' | 'panel' | 'dark' | 'accent';
type G = (name: string) => string;

/** Projection isométrique : x → droite, z → profondeur, y → hauteur. */
const screen = ([x, y, z]: P3): [number, number] => [
  160 + (x - z) * COS,
  106 + (x + z) * SIN - y,
];

const poly = (points: P3[]) =>
  points
    .map((point) => {
      const [x, y] = screen(point);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

/** Repère local de la face z = constante (face « avant »). */
const faceZ = (x0: number, y0: number, z0: number) => {
  const [ox, oy] = screen([x0, y0, z0]);
  return `matrix(${COS} ${SIN} 0 -1 ${ox.toFixed(2)} ${oy.toFixed(2)})`;
};

/** Repère local de la face x = constante (face « latérale »). */
const faceX = (x0: number, y0: number, z0: number) => {
  const [ox, oy] = screen([x0, y0, z0]);
  return `matrix(${-COS} ${SIN} 0 -1 ${ox.toFixed(2)} ${oy.toFixed(2)})`;
};

/** Repère local de la face y = constante (face « dessus »). */
const faceY = (x0: number, y0: number, z0: number) => {
  const [ox, oy] = screen([x0, y0, z0]);
  return `matrix(${COS} ${SIN} ${-COS} ${SIN} ${ox.toFixed(2)} ${oy.toFixed(2)})`;
};

const TONES: Record<Exclude<Tone, 'accent'>, Record<'top' | 'front' | 'side', [string, string]>> = {
  metal: { top: ['#4e739d', '#1e3854'], front: ['#17304a', '#0a1522'], side: ['#0d1e33', '#050d18'] },
  panel: { top: ['#183553', '#0a1a2c'], front: ['#0a1829', '#040c16'], side: ['#071322', '#030810'] },
  dark: { top: ['#0b1928', '#050e17'], front: ['#071320', '#030a12'], side: ['#050e19', '#02060c'] },
};

/** Volume 3D : trois faces visibles, chacune avec son propre dégradé. */
function Box({
  g,
  x,
  y,
  z,
  w,
  h,
  d,
  tone = 'metal',
  opacity = 1,
  edge,
  edgeOpacity = 0.4,
}: {
  g: G;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  tone?: Tone;
  opacity?: number;
  edge?: string;
  edgeOpacity?: number;
}) {
  const A: P3 = [x, y + h, z];
  const B: P3 = [x + w, y + h, z];
  const C: P3 = [x + w, y + h, z + d];
  const D: P3 = [x, y + h, z + d];
  const E: P3 = [x, y, z + d];
  const F: P3 = [x + w, y, z + d];
  const H: P3 = [x + w, y, z];

  const stroke = edge ? { stroke: edge, strokeOpacity: edgeOpacity, strokeWidth: 0.7 } : {};

  return (
    <g opacity={opacity}>
      <polygon points={poly([D, C, F, E])} fill={`url(#${g(`${tone}-front`)})`} {...stroke} />
      <polygon points={poly([B, C, F, H])} fill={`url(#${g(`${tone}-side`)})`} {...stroke} />
      <polygon points={poly([A, B, C, D])} fill={`url(#${g(`${tone}-top`)})`} {...stroke} />
    </g>
  );
}

/** Ventilateur dessiné dans le plan de la face avant (perspective correcte). */
function Fan({ cx, cy, r, color, g }: { cx: number; cy: number; r: number; color: string; g: G }) {
  const blades = Array.from({ length: 9 }, (_, index) => index * 40);
  return (
    <g transform={`translate(${cx.toFixed(2)} ${cy.toFixed(2)})`}>
      <circle r={r} fill={`url(#${g('fanCore')})`} stroke="#03090f" strokeWidth={1.2} />
      {blades.map((angle) => (
        <path
          key={angle}
          d={`M0 0 Q ${(r * 0.6).toFixed(2)} ${(-r * 0.2).toFixed(2)} ${(r * 0.9).toFixed(2)} ${(r * 0.04).toFixed(2)} Q ${(r * 0.5).toFixed(2)} ${(r * 0.32).toFixed(2)} 0 0 Z`}
          fill="#20415f"
          fillOpacity={0.92}
          stroke={color}
          strokeOpacity={0.22}
          strokeWidth={0.5}
          transform={`rotate(${angle})`}
        />
      ))}
      <circle r={r * 0.34} fill="#0a1626" stroke={color} strokeOpacity={0.55} strokeWidth={0.9} />
      <circle r={r * 0.34} fill={`url(#${g('fanHub')})`} />
      <circle r={r * 0.11} fill={color} opacity={0.95} />
      <circle r={r} fill="none" stroke={color} strokeOpacity={0.45} strokeWidth={1.1} />
    </g>
  );
}

type SceneProps = { g: G; color: string };

/** V0 — processeur gravé sur carte mère. */
function SceneDie({ g, color }: SceneProps) {
  return (
    <g>
      <Box g={g} x={-78} y={0} z={-62} w={156} h={9} d={124} tone="panel" edge={color} edgeOpacity={0.22} />

      <g transform={faceY(-78, 9, -62)} opacity={0.65}>
        {[16, 38, 60, 82, 104].map((offset) => (
          <rect key={`h${offset}`} x={0} y={offset} width={156} height={1} fill={color} opacity={0.3} />
        ))}
        {[22, 54, 86, 118, 142].map((offset) => (
          <rect key={`v${offset}`} x={offset} y={0} width={1} height={124} fill={color} opacity={0.2} />
        ))}
        <rect x={20} y={20} width={116} height={84} rx={6} fill="none" stroke={color} strokeOpacity={0.28} />
      </g>

      {[-62, -50, -38].map((z, index) => (
        <Box
          key={z}
          g={g}
          x={-42}
          y={9}
          z={z}
          w={84}
          h={26 - index * 3}
          d={6}
          tone="metal"
          edge={color}
          edgeOpacity={0.18}
        />
      ))}

      <Box g={g} x={-38} y={9} z={-34} w={76} h={14} d={68} tone="metal" edge={color} edgeOpacity={0.5} />

      <g transform={faceY(-38, 23, -34)}>
        <rect x={10} y={10} width={56} height={48} rx={4} fill="#030a13" stroke={color} strokeOpacity={0.5} />
        <rect
          x={16}
          y={16}
          width={44}
          height={36}
          rx={3}
          fill={color}
          opacity={0.55}
          filter={`url(#${g('bloom')})`}
        />
        <rect x={16} y={16} width={44} height={36} rx={3} fill={`url(#${g('die')})`} />
        <rect x={16} y={16} width={44} height={36} rx={3} fill="none" stroke="#eafcff" strokeOpacity={0.4} />
      </g>

      {[-30, -22, -14, -6, 2, 10, 18, 26].map((offset) => (
        <Box key={`pin${offset}`} g={g} x={offset} y={9} z={34} w={4} h={3} d={9} tone="metal" opacity={0.9} />
      ))}
      {[-30, -22, -14, -6, 2, 10, 18, 26].map((offset) => (
        <Box key={`pinb${offset}`} g={g} x={offset} y={9} z={-43} w={4} h={3} d={9} tone="metal" opacity={0.7} />
      ))}

      {[
        [-64, -52],
        [52, -52],
        [-64, 44],
        [52, 44],
      ].map(([x, z]) => (
        <Box key={`post${x}${z}`} g={g} x={x} y={9} z={z} w={10} h={7} d={10} tone="metal" edge={color} edgeOpacity={0.3} />
      ))}
    </g>
  );
}

/** V1 / V2 — carte graphique : simple ou double ventilateur. */
function SceneGpu({ g, color, dual }: SceneProps & { dual?: boolean }) {
  const width = dual ? 152 : 124;
  const height = dual ? 84 : 72;
  const left = -width / 2;
  const shroudZ = dual ? -36 : -34;
  const shroudD = dual ? 24 : 22;
  const frontZ = shroudZ + shroudD;
  const innerW = width - 10;
  const innerH = height - 18;
  const fanR = dual ? 20 : 26;

  return (
    <g>
      <Box
        g={g}
        x={left}
        y={4}
        z={shroudZ - 9}
        w={width}
        h={height}
        d={9}
        tone="panel"
        edge={color}
        edgeOpacity={0.35}
      />

      <Box g={g} x={left + 14} y={2} z={frontZ - 2} w={56} h={5} d={12} tone="metal" edge={color} edgeOpacity={0.25} />

      <Box
        g={g}
        x={left + 5}
        y={10}
        z={shroudZ}
        w={innerW}
        h={innerH}
        d={shroudD}
        tone="metal"
        edge={color}
        edgeOpacity={0.5}
      />

      <Box g={g} x={left + 5} y={height - 8} z={shroudZ} w={innerW} h={4} d={shroudD} tone="accent" />
      <Box g={g} x={left + 5} y={10} z={frontZ - 1.5} w={innerW} h={3} d={1.5} tone="accent" opacity={0.85} />

      <g transform={faceZ(left + 5, 10, frontZ)}>
        {dual ? (
          <>
            <Fan cx={innerW * 0.28} cy={innerH / 2} r={fanR} color={color} g={g} />
            <Fan cx={innerW * 0.72} cy={innerH / 2} r={fanR} color={color} g={g} />
          </>
        ) : (
          <Fan cx={innerW / 2} cy={innerH / 2} r={fanR} color={color} g={g} />
        )}
        <rect x={4} y={4} width={8} height={2.4} rx={1.2} fill={color} opacity={0.7} />
        <rect x={innerW - 12} y={4} width={8} height={2.4} rx={1.2} fill="#00E5A0" opacity={0.8} />
      </g>

      <g transform={faceX(left + width, 10, shroudZ)}>
        {[8, 22, 36].map((offset) => (
          <rect
            key={offset}
            x={4}
            y={offset}
            width={11}
            height={8}
            rx={1.6}
            fill="#030a13"
            stroke={color}
            strokeOpacity={0.55}
          />
        ))}
        <rect x={4} y={52} width={11} height={6} rx={1.4} fill="#030a13" stroke={color} strokeOpacity={0.3} />
      </g>
    </g>
  );
}

/** Baie de serveurs : empilement d'unités avec grilles et diodes. */
function RackStack({
  g,
  color,
  x = 0,
  z = 0,
  units,
  w = 92,
  d = 78,
  unitH = 11,
  gap = 3,
  trays = 0,
}: {
  g: G;
  color: string;
  x?: number;
  z?: number;
  units: number;
  w?: number;
  d?: number;
  unitH?: number;
  gap?: number;
  trays?: number;
}) {
  const left = x - w / 2;
  const z0 = z - d / 2;
  const totalH = units * (unitH + gap) + 4;
  const leds = [color, '#00E5A0', '#FF9B16'];

  return (
    <g>
      <Box
        g={g}
        x={left - 7}
        y={-7}
        z={z0 - 7}
        w={w + 14}
        h={7}
        d={d + 14}
        tone="dark"
        edge={color}
        edgeOpacity={0.2}
      />

      {[-6, w - 1].map((offset) => (
        <Box
          key={`rail${offset}`}
          g={g}
          x={left + offset}
          y={0}
          z={z0 - 5}
          w={7}
          h={totalH}
          d={7}
          tone="metal"
          opacity={0.9}
        />
      ))}

      {Array.from({ length: units }).map((_, index) => {
        const y = index * (unitH + gap);
        const isTray = trays > 0 && index < trays;
        return (
          <g key={`unit${index}`}>
            <Box
              g={g}
              x={left}
              y={y}
              z={z0}
              w={w}
              h={unitH}
              d={d}
              tone={index % 2 ? 'panel' : 'metal'}
              edge={color}
              edgeOpacity={0.22}
            />
            {isTray && (
              <Box g={g} x={left + 8} y={y + 1} z={z0 + d} w={w - 16} h={unitH - 3} d={9} tone="accent" />
            )}
            <g transform={faceZ(left, y, z0 + d)}>
              {Array.from({ length: 8 }).map((__, slot) => (
                <rect
                  key={slot}
                  x={7 + slot * 6.4}
                  y={2.6}
                  width={3.4}
                  height={unitH - 5.2}
                  rx={1.2}
                  fill="#03090f"
                  opacity={0.9}
                />
              ))}
              <circle cx={w - 12} cy={unitH / 2} r={2} fill={leds[index % leds.length]} opacity={0.95} />
              <circle cx={w - 12} cy={unitH / 2} r={3.6} fill={leds[index % leds.length]} opacity={0.22} />
            </g>
          </g>
        );
      })}

      <Box
        g={g}
        x={left + w}
        y={2}
        z={z0 + 8}
        w={2.4}
        h={totalH - 8}
        d={d - 16}
        tone="accent"
        opacity={0.9}
      />
    </g>
  );
}

/** V3 / V4 — baie serveur, avec ou sans tiroirs GPU. */
function SceneRack({ g, color, heavy }: SceneProps & { heavy?: boolean }) {
  return (
    <g>
      <RackStack g={g} color={color} units={heavy ? 9 : 6} w={heavy ? 104 : 92} d={heavy ? 84 : 78} trays={heavy ? 4 : 0} />
      {heavy &&
        [-30, 6, 42].map((offset) => (
          <path
            key={`cable${offset}`}
            d={`M ${(118 + offset * 0.4).toFixed(1)} ${(150 - offset * 0.2).toFixed(1)} q 26 16 52 6`}
            fill="none"
            stroke={color}
            strokeOpacity={0.35}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        ))}
    </g>
  );
}

/** V5 — grappe de nœuds interconnectés. */
function SceneCluster({ g, color }: SceneProps) {
  return (
    <g>
      <Box g={g} x={-104} y={-9} z={-74} w={208} h={9} d={148} tone="dark" edge={color} edgeOpacity={0.28} />

      <RackStack g={g} color={color} x={-56} z={10} units={5} w={62} d={58} unitH={9} gap={2.5} />
      <RackStack g={g} color={color} x={4} z={-38} units={6} w={66} d={60} unitH={9} gap={2.5} trays={2} />
      <RackStack g={g} color={color} x={52} z={24} units={4} w={56} d={52} unitH={9} gap={2.5} />

      <path
        d="M 108 138 Q 140 116 156 96"
        fill="none"
        stroke={color}
        strokeOpacity={0.55}
        strokeWidth={2}
        strokeLinecap="round"
        filter={`url(#${g('bloom')})`}
      />
      <path
        d="M 196 150 Q 214 120 190 104"
        fill="none"
        stroke={color}
        strokeOpacity={0.4}
        strokeWidth={1.6}
        strokeLinecap="round"
      />
      <path
        d="M 156 96 Q 176 118 196 150"
        fill="none"
        stroke={color}
        strokeOpacity={0.28}
        strokeWidth={1.2}
        strokeLinecap="round"
      />

      {[
        [110, 137],
        [156, 96],
        [196, 150],
      ].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={2.6} fill={color} opacity={0.9} />
      ))}
    </g>
  );
}

/** V6 — cœur quantique : cube lévitant, anneaux orbitaux, faisceau. */
function SceneCore({ g, color }: SceneProps) {
  return (
    <g>
      <Box g={g} x={-72} y={-8} z={-52} w={144} h={8} d={104} tone="dark" edge={color} edgeOpacity={0.3} />
      <Box g={g} x={-42} y={0} z={-30} w={84} h={4} d={60} tone="accent" opacity={0.5} />

      <ellipse cx={160} cy={96} rx={70} ry={20} fill={color} opacity={0.16} filter={`url(#${g('blur')})`} />

      <g transform="rotate(-14 160 96)">
        <ellipse cx={160} cy={96} rx={84} ry={28} fill="none" stroke={`url(#${g('ring')})`} strokeWidth={2.6} />
        <ellipse
          cx={160}
          cy={96}
          rx={84}
          ry={28}
          fill="none"
          stroke={color}
          strokeOpacity={0.25}
          strokeWidth={6}
          filter={`url(#${g('bloom')})`}
        />
      </g>
      <g transform="rotate(22 160 96)">
        <ellipse cx={160} cy={96} rx={62} ry={20} fill="none" stroke={color} strokeOpacity={0.42} strokeWidth={1.6} />
      </g>

      <g transform="rotate(-8 160 96)">
        <Box g={g} x={-26} y={26} z={-26} w={52} h={52} d={52} tone="metal" edge={color} edgeOpacity={0.6} />
        <Box g={g} x={-26} y={76} z={-26} w={52} h={3} d={52} tone="accent" opacity={0.9} />
      </g>

      <circle cx={160} cy={70} r={9} fill={color} opacity={0.9} filter={`url(#${g('bloom')})`} />
      <circle cx={160} cy={70} r={4.5} fill="#eafcff" />

      <circle cx={92} cy={110} r={3.2} fill={color} />
      <circle cx={228} cy={84} r={2.6} fill="#00E5D0" />
      <circle cx={196} cy={132} r={2} fill="#FF9B16" />
    </g>
  );
}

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
  const g: G = (name) => `${name}-${key}`;
  const color = accent || '#00D9F5';
  const shape = (VARIANTS as readonly string[]).includes(variant || '')
    ? (variant as MachineVariant)
    : 'cpu';

  return (
    <svg
      className={`machine-art ${className}`.trim()}
      viewBox="0 0 320 200"
      role="img"
      aria-label={`Rendu 3D machine ${shape}`}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        {(Object.keys(TONES) as Array<keyof typeof TONES>).map((tone) => (
          <g key={tone}>
            <linearGradient id={g(`${tone}-top`)} x1="0" y1="0" x2="0.9" y2="1">
              <stop offset="0%" stopColor={TONES[tone].top[0]} />
              <stop offset="100%" stopColor={TONES[tone].top[1]} />
            </linearGradient>
            <linearGradient id={g(`${tone}-front`)} x1="0" y1="0" x2="0.35" y2="1">
              <stop offset="0%" stopColor={TONES[tone].front[0]} />
              <stop offset="100%" stopColor={TONES[tone].front[1]} />
            </linearGradient>
            <linearGradient id={g(`${tone}-side`)} x1="0" y1="0" x2="0.35" y2="1">
              <stop offset="0%" stopColor={TONES[tone].side[0]} />
              <stop offset="100%" stopColor={TONES[tone].side[1]} />
            </linearGradient>
          </g>
        ))}

        <linearGradient id={g('accent-top')} x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.95} />
          <stop offset="100%" stopColor={color} stopOpacity={0.5} />
        </linearGradient>
        <linearGradient id={g('accent-front')} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.8} />
          <stop offset="100%" stopColor={color} stopOpacity={0.24} />
        </linearGradient>
        <linearGradient id={g('accent-side')} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.6} />
          <stop offset="100%" stopColor={color} stopOpacity={0.14} />
        </linearGradient>

        <linearGradient id={g('bg')} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0%" stopColor="#0b2240" />
          <stop offset="52%" stopColor="#061729" />
          <stop offset="100%" stopColor="#030c17" />
        </linearGradient>
        <radialGradient id={g('halo')} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={color} stopOpacity={0.42} />
          <stop offset="55%" stopColor={color} stopOpacity={0.1} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </radialGradient>
        <radialGradient id={g('floor')} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={color} stopOpacity={0.3} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </radialGradient>
        <radialGradient id={g('fanCore')} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#0e2036" />
          <stop offset="100%" stopColor="#050e19" />
        </radialGradient>
        <radialGradient id={g('fanHub')} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#3c648c" />
          <stop offset="100%" stopColor="#0b1a2b" />
        </radialGradient>
        <linearGradient id={g('die')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.95} />
          <stop offset="60%" stopColor="#ffffff" stopOpacity={0.5} />
          <stop offset="100%" stopColor={color} stopOpacity={0.7} />
        </linearGradient>
        <linearGradient id={g('ring')} x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0%" stopColor={color} stopOpacity={0.15} />
          <stop offset="45%" stopColor={color} stopOpacity={0.95} />
          <stop offset="100%" stopColor={color} stopOpacity={0.15} />
        </linearGradient>
        <linearGradient id={g('edgeLine')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={color} stopOpacity={0} />
          <stop offset="50%" stopColor={color} stopOpacity={0.9} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
        <pattern id={g('grid')} width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M20 0H0V20" fill="none" stroke={color} strokeOpacity={0.13} strokeWidth={0.7} />
        </pattern>

        <filter id={g('blur')} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <filter id={g('bloom')} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="3.4" />
        </filter>
        <filter id={g('shadow')} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>

      <rect width="320" height="200" fill={`url(#${g('bg')})`} />
      <rect width="320" height="200" fill={`url(#${g('grid')})`} opacity={0.5} />
      <ellipse cx="160" cy="96" rx="150" ry="88" fill={`url(#${g('halo')})`} />
      <rect x="0" y="0" width="320" height="1.4" fill={`url(#${g('edgeLine')})`} opacity={0.85} />

      <ellipse cx="160" cy="156" rx="104" ry="22" fill={`url(#${g('floor')})`} />
      <ellipse cx="160" cy="152" rx="66" ry="9" fill="#02060c" opacity={0.5} filter={`url(#${g('shadow')})`} />

      {shape === 'cpu' && <SceneDie g={g} color={color} />}
      {shape === 'layers' && <SceneGpu g={g} color={color} />}
      {shape === 'database' && <SceneGpu g={g} color={color} dual />}
      {shape === 'server' && <SceneRack g={g} color={color} />}
      {shape === 'boxes' && <SceneRack g={g} color={color} heavy />}
      {shape === 'radar' && <SceneCluster g={g} color={color} />}
      {shape === 'orbit' && <SceneCore g={g} color={color} />}

      <rect x="0" y="0" width="320" height="200" fill="none" stroke={color} strokeOpacity={0.14} />
    </svg>
  );
}
