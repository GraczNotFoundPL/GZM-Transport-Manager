import React from 'react';
import { BusClass } from '../types/transit';

interface BusBlueprintSvgProps {
  busClass: BusClass;
  lengthMeters: number;
}

/**
 * Technical side-profile SVG diagram for each bus class in the fleet catalog.
 */
export const BusBlueprintSvg: React.FC<BusBlueprintSvgProps> = ({
  busClass,
  lengthMeters,
}) => {
  const isArticulated = busClass === 'articulated' || busClass === 'electric_articulated';
  const isMini = busClass === 'minibus';
  const isElectric = busClass === 'electric' || busClass === 'electric_articulated';
  const isHybrid = busClass === 'hybrid';

  const accent = isElectric ? '#10B981' : isHybrid ? '#38BDF8' : '#F5B700';

  const bodyX = isArticulated ? 22 : isMini ? 78 : 50;
  const bodyW = isArticulated ? 276 : isMini ? 164 : 220;

  return (
    <div className="w-full h-full bg-[#0A0D13] relative flex items-center justify-center p-4 overflow-hidden">
      {/* Subtle blueprint grid */}
      <svg className="absolute inset-0 w-full h-full opacity-20" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id={`bp-${busClass}`} width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#334155" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#bp-${busClass})`} />
      </svg>

      {/* Class tag */}
      <div
        className="absolute top-3 left-3 px-2 py-0.5 rounded text-[10px] font-mono font-bold border"
        style={{
          color: accent,
          borderColor: `${accent}55`,
          backgroundColor: `${accent}14`,
        }}
      >
        {isElectric
          ? 'ZEROEMISYJNY'
          : isHybrid
          ? 'HYBRYDA'
          : isArticulated
          ? 'PRZEGUBOWY 18M'
          : isMini
          ? 'MINIBUS 9M'
          : 'STANDARD 12M'}
      </div>

      <svg
        viewBox="0 0 320 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative w-full max-w-[300px] h-auto"
      >
        {/* Ground line */}
        <line x1="14" y1="92" x2="306" y2="92" stroke="#334155" strokeWidth="1.5" />

        {/* Roof battery / hybrid / HVAC packs */}
        {isElectric ? (
          <>
            <rect x={bodyX + 26} y="22" width="66" height="8" rx="3" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="1.5" />
            {isArticulated && (
              <rect x={bodyX + 168} y="22" width="58" height="8" rx="3" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="1.5" />
            )}
            {/* Pantograph */}
            <path d={`M ${bodyX + 52} 22 L ${bodyX + 60} 12 L ${bodyX + 68} 22`} stroke={accent} strokeWidth="1.5" strokeLinecap="round" />
            <line x1={bodyX + 50} y1="12" x2={bodyX + 70} y2="12" stroke={accent} strokeWidth="2" strokeLinecap="round" />
          </>
        ) : isHybrid ? (
          <rect x={bodyX + 34} y="23" width="58" height="7" rx="2.5" fill={accent} fillOpacity="0.22" stroke={accent} strokeWidth="1.5" />
        ) : (
          <rect x={bodyX + 38} y="25" width="44" height="5" rx="2" fill="#1E2533" stroke="#64748B" strokeWidth="1.2" />
        )}

        {/* Main bus body */}
        <rect
          x={bodyX}
          y="30"
          width={bodyW}
          height="50"
          rx="8"
          fill="#121826"
          stroke={accent}
          strokeWidth="2"
        />

        {/* Lower GZM yellow/accent livery stripe */}
        <path
          d={`M ${bodyX + 2} 66 H ${bodyX + bodyW - 2} V 72 Q ${bodyX + bodyW - 2} 79 ${bodyX + bodyW - 9} 79 H ${bodyX + 9} Q ${bodyX + 2} 79 ${bodyX + 2} 72 Z`}
          fill={accent}
          fillOpacity="0.88"
        />

        {/* Front windshield */}
        <path
          d={`M ${bodyX + bodyW - 28} 36 H ${bodyX + bodyW - 7} Q ${bodyX + bodyW - 3} 36 ${bodyX + bodyW - 3} 42 V 60 H ${bodyX + bodyW - 28} Z`}
          fill="#050608"
          stroke="#475569"
          strokeWidth="1.2"
        />

        {/* Side windows */}
        {isArticulated ? (
          <>
            <rect x={bodyX + 10} y="37" width="38" height="22" rx="3" fill="#050608" stroke="#475569" strokeWidth="1" />
            <rect x={bodyX + 54} y="37" width="38" height="22" rx="3" fill="#050608" stroke="#475569" strokeWidth="1" />
            <rect x={bodyX + 98} y="37" width="32" height="22" rx="3" fill="#050608" stroke="#475569" strokeWidth="1" />
            {/* Articulated accordion joint */}
            <rect x={bodyX + 135} y="31" width="18" height="48" fill="#0A0C10" stroke="#64748B" strokeWidth="1.2" />
            <line x1={bodyX + 141} y1="31" x2={bodyX + 141} y2="79" stroke="#334155" strokeWidth="1" />
            <line x1={bodyX + 147} y1="31" x2={bodyX + 147} y2="79" stroke="#334155" strokeWidth="1" />
            <rect x={bodyX + 159} y="37" width="38" height="22" rx="3" fill="#050608" stroke="#475569" strokeWidth="1" />
            <rect x={bodyX + 203} y="37" width="38" height="22" rx="3" fill="#050608" stroke="#475569" strokeWidth="1" />
          </>
        ) : isMini ? (
          <>
            <rect x={bodyX + 12} y="37" width="36" height="22" rx="3" fill="#050608" stroke="#475569" strokeWidth="1" />
            <rect x={bodyX + 54} y="37" width="36" height="22" rx="3" fill="#050608" stroke="#475569" strokeWidth="1" />
            <rect x={bodyX + 96} y="37" width="32" height="22" rx="3" fill="#050608" stroke="#475569" strokeWidth="1" />
          </>
        ) : (
          <>
            <rect x={bodyX + 12} y="37" width="40" height="22" rx="3" fill="#050608" stroke="#475569" strokeWidth="1" />
            <rect x={bodyX + 58} y="37" width="40" height="22" rx="3" fill="#050608" stroke="#475569" strokeWidth="1" />
            <rect x={bodyX + 104} y="37" width="40" height="22" rx="3" fill="#050608" stroke="#475569" strokeWidth="1" />
            <rect x={bodyX + 150} y="37" width="34" height="22" rx="3" fill="#050608" stroke="#475569" strokeWidth="1" />
          </>
        )}

        {/* Headlight & destination LED matrix hint */}
        <rect x={bodyX + bodyW - 22} y="33" width="14" height="3.5" rx="1" fill="#F5B700" />
        <rect x={bodyX + bodyW - 7} y="68" width="6" height="4" rx="1" fill="#FFFFFF" />

        {/* Wheels */}
        {(isArticulated
          ? [bodyX + 46, bodyX + 116, bodyX + 232]
          : [bodyX + 40, bodyX + bodyW - 44]
        ).map((wx) => (
          <g key={wx}>
            <circle cx={wx} cy="82" r="10.5" fill="#050608" stroke="#94A3B8" strokeWidth="2.5" />
            <circle cx={wx} cy="82" r="4" fill={accent} />
          </g>
        ))}

        {/* Dimension ruler */}
        <line x1={bodyX} y1="106" x2={bodyX + bodyW} y2="106" stroke="#475569" strokeWidth="1" />
        <line x1={bodyX} y1="102" x2={bodyX} y2="110" stroke="#475569" strokeWidth="1" />
        <line x1={bodyX + bodyW} y1="102" x2={bodyX + bodyW} y2="110" stroke="#475569" strokeWidth="1" />
        <text
          x={bodyX + bodyW / 2}
          y="116"
          fill="#94A3B8"
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
          textAnchor="middle"
        >
          {lengthMeters},0 m
        </text>
      </svg>
    </div>
  );
};
