import { ELEMENT_META, RARITY_META } from '../game/data';
import { MonsterData } from '../game/types';

interface MonsterGlyphProps {
  monster: MonsterData;
  size?: number;
  evolved?: boolean;
  level?: number;
}

/** Renderiza sprites geométricos vectoriales placeholder fieles al prototipo de Unity */
export function MonsterGlyph({ monster, size = 44, evolved = false, level }: MonsterGlyphProps) {
  const rarity = RARITY_META[monster.rarity];
  const element = ELEMENT_META[monster.element];
  const half = size / 2;
  const r = size * 0.36;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        {evolved && (
          <circle
            cx={half}
            cy={half}
            r={size * 0.46}
            fill="none"
            stroke="#E5A93C"
            strokeWidth={1.5}
            strokeDasharray="3 2"
          />
        )}

        {monster.shape === 'circle' && (
          <>
            <circle
              cx={half}
              cy={half}
              r={r}
              fill={monster.color}
              stroke={rarity.color}
              strokeWidth={2}
            />
            <circle cx={half - r * 0.28} cy={half - r * 0.22} r={r * 0.22} fill={monster.accentColor} />
          </>
        )}

        {monster.shape === 'square' && (
          <>
            <rect
              x={half - r * 0.9}
              y={half - r * 0.9}
              width={r * 1.8}
              height={r * 1.8}
              rx={size * 0.1}
              fill={monster.color}
              stroke={rarity.color}
              strokeWidth={2}
            />
            <rect
              x={half - r * 0.38}
              y={half - r * 0.38}
              width={r * 0.76}
              height={r * 0.76}
              rx={2}
              fill={monster.accentColor}
            />
          </>
        )}

        {monster.shape === 'diamond' && (
          <>
            <polygon
              points={`${half},${half - r * 1.08} ${half + r * 1.02},${half} ${half},${half + r * 1.08} ${half - r * 1.02},${half}`}
              fill={monster.color}
              stroke={rarity.color}
              strokeWidth={2}
            />
            <polygon
              points={`${half},${half - r * 0.45} ${half + r * 0.4},${half} ${half},${half + r * 0.45} ${half - r * 0.4},${half}`}
              fill={monster.accentColor}
            />
          </>
        )}

        {monster.shape === 'triangle' && (
          <>
            <polygon
              points={`${half},${half - r * 1.05} ${half + r * 1.04},${half + r * 0.85} ${half - r * 1.04},${half + r * 0.85}`}
              fill={monster.color}
              stroke={rarity.color}
              strokeWidth={2}
            />
            <circle cx={half} cy={half + r * 0.2} r={r * 0.25} fill={monster.accentColor} />
          </>
        )}

        {monster.shape === 'hex' && (
          <>
            <polygon
              points={Array.from({ length: 6 }, (_, i) => {
                const a = (Math.PI / 3) * i - Math.PI / 6;
                return `${half + Math.cos(a) * r * 1.05},${half + Math.sin(a) * r * 1.05}`;
              }).join(' ')}
              fill={monster.color}
              stroke={rarity.color}
              strokeWidth={2}
            />
            <circle cx={half} cy={half} r={r * 0.34} fill={monster.accentColor} />
          </>
        )}
      </svg>

      {/* Marca elemental discreta */}
      {monster.element !== 'neutral' && (
        <span
          className="absolute -top-0.5 -right-0.5 flex items-center justify-center rounded-sm text-[9px] font-bold font-mono leading-none px-1 py-0.5"
          style={{
            backgroundColor: '#0E1318',
            color: element.color,
            border: `1px solid ${element.color}`,
          }}
        >
          {element.symbol}
        </span>
      )}

      {level !== undefined && (
        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1 rounded-sm bg-[#0E1318] border border-[#2C3745] text-[9px] font-mono tabular-nums leading-tight text-[#EEF1F4]">
          {level}
        </span>
      )}
    </div>
  );
}
