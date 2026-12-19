import React from 'react';

interface GzmNetworkPanelProps {
  className?: string;
}

/**
 * Technical schematic diagram of the GZM metropolitan transit corridors
 * (pure vector geometry, no raster or AI-generated imagery).
 */
export const GzmNetworkPanel: React.FC<GzmNetworkPanelProps> = ({ className = '' }) => {
  return (
    <div className={`absolute inset-0 overflow-hidden bg-[#07090D] ${className}`}>
      {/* Subtle architectural blueprint grid */}
      <svg
        className="absolute inset-0 w-full h-full opacity-20"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="gzmGrid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#334155" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#gzmGrid)" />
      </svg>

      {/* Stylized GZM metropolitan transit corridor schematic */}
      <svg
        viewBox="0 0 560 560"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute inset-0 w-full h-full object-cover opacity-80"
        preserveAspectRatio="xMidYMid slice"
      >
        {/* Soft vignette rings around Katowice hub */}
        <circle cx="315" cy="275" r="175" stroke="#1E2533" strokeWidth="1" strokeDasharray="4 6" />
        <circle cx="315" cy="275" r="110" stroke="#1E2533" strokeWidth="1" strokeDasharray="3 5" />

        {/* West-East main DTŚ corridor (Gliwice - Zabrze - Ruda - Chorzów - Katowice - Sosnowiec - DG) */}
        <path
          d="M 55 245 L 135 238 L 210 250 L 265 256 L 315 275 L 395 255 L 470 225 L 520 205"
          stroke="#F5B700"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* North-South Bytom - Chorzów - Katowice - Mikołów - Tychy */}
        <path
          d="M 225 110 L 255 180 L 265 256 L 315 275 L 302 365 L 285 450"
          stroke="#2563EB"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* North branch Piekary - Bytom - Zabrze - Gliwice */}
        <path
          d="M 315 80 L 225 110 L 145 165 L 135 238 L 55 245"
          stroke="#0D9488"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* East ring Sosnowiec - Będzin - Dąbrowa - Mysłowice - Katowice */}
        <path
          d="M 315 275 L 390 315 L 425 280 L 395 255 L 420 175 L 470 225"
          stroke="#64748B"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="8 6"
        />

        {/* Stations */}
        {[
          { x: 55, y: 245, label: 'Gliwice', align: 'start', dx: 0, dy: -16 },
          { x: 135, y: 238, label: 'Zabrze', align: 'middle', dx: 0, dy: 24 },
          { x: 225, y: 110, label: 'Bytom', align: 'end', dx: -12, dy: 4 },
          { x: 265, y: 256, label: 'Chorzów', align: 'middle', dx: -8, dy: -16 },
          { x: 315, y: 275, label: 'Katowice', align: 'middle', dx: 0, dy: 28, main: true },
          { x: 395, y: 255, label: 'Sosnowiec', align: 'middle', dx: 0, dy: -16 },
          { x: 470, y: 225, label: 'Dąbrowa G.', align: 'end', dx: 4, dy: -16 },
          { x: 420, y: 175, label: 'Będzin', align: 'start', dx: 12, dy: 4 },
          { x: 390, y: 315, label: 'Mysłowice', align: 'start', dx: 12, dy: 6 },
          { x: 302, y: 365, label: 'Mikołów', align: 'end', dx: -12, dy: 5 },
          { x: 285, y: 450, label: 'Tychy', align: 'start', dx: 12, dy: 5 },
          { x: 315, y: 80, label: 'Piekary Śl.', align: 'start', dx: 12, dy: 4 },
        ].map((st) => (
          <g key={st.label}>
            <circle
              cx={st.x}
              cy={st.y}
              r={st.main ? 9 : 5.5}
              fill="#07090D"
              stroke={st.main ? '#F5B700' : '#E2E8F0'}
              strokeWidth={st.main ? 3.5 : 2}
            />
            <text
              x={st.x + st.dx}
              y={st.y + st.dy}
              fill={st.main ? '#F5B700' : '#94A3B8'}
              fontSize={st.main ? '13' : '11'}
              fontWeight={st.main ? '700' : '600'}
              fontFamily="JetBrains Mono, monospace"
              textAnchor={st.align as 'start' | 'middle' | 'end'}
            >
              {st.label}
            </text>
          </g>
        ))}

        {/* Route badges */}
        <g transform="translate(160, 212)">
          <rect width="34" height="18" rx="4" fill="#F5B700" />
          <text x="17" y="13" fill="#050608" fontSize="10" fontWeight="800" fontFamily="JetBrains Mono, monospace" textAnchor="middle">
            DTŚ
          </text>
        </g>
        <g transform="translate(318, 170)">
          <rect width="28" height="18" rx="4" fill="#2563EB" />
          <text x="14" y="13" fill="#FFFFFF" fontSize="10" fontWeight="800" fontFamily="JetBrains Mono, monospace" textAnchor="middle">
            M1
          </text>
        </g>
        <g transform="translate(230, 390)">
          <rect width="28" height="18" rx="4" fill="#0D9488" />
          <text x="14" y="13" fill="#FFFFFF" fontSize="10" fontWeight="800" fontFamily="JetBrains Mono, monospace" textAnchor="middle">
            M2
          </text>
        </g>
      </svg>

      {/* Soft dark gradient for text readability */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#050608] via-[#050608]/35 to-[#050608]/55" />
    </div>
  );
};
