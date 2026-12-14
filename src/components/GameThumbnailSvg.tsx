import React from 'react';

interface Props {
  gameId: string;
  accent: string;
  secondary: string;
}

export const GameThumbnailSvg: React.FC<Props> = ({ gameId, accent, secondary }) => {
  const gradId = `g-${gameId}`;

  return (
    <svg
      viewBox="0 0 320 180"
      className="h-full w-full object-cover"
      role="img"
      aria-label={`${gameId} artwork`}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0D1426" />
          <stop offset="100%" stopColor="#070A12" />
        </linearGradient>
      </defs>
      <rect width="320" height="180" fill={`url(#${gradId})`} />

      {/* Subtle ambient radial glow */}
      <circle cx="240" cy="40" r="95" fill={accent} fillOpacity="0.11" />
      <circle cx="70" cy="150" r="85" fill={secondary} fillOpacity="0.1" />

      {gameId === 'neon-metro-dash' && (
        <g>
          <line x1="160" y1="44" x2="26" y2="180" stroke={accent} strokeWidth="2.5" strokeOpacity="0.85" />
          <line x1="160" y1="44" x2="115" y2="180" stroke="#94A3B8" strokeWidth="1.5" strokeOpacity="0.35" />
          <line x1="160" y1="44" x2="205" y2="180" stroke="#94A3B8" strokeWidth="1.5" strokeOpacity="0.35" />
          <line x1="160" y1="44" x2="294" y2="180" stroke={accent} strokeWidth="2.5" strokeOpacity="0.85" />
          <rect x="76" y="78" width="44" height="48" rx="4" fill="#1E1B4B" stroke={secondary} strokeWidth="2" />
          <rect x="84" y="86" width="28" height="14" rx="2" fill={accent} />
          <circle cx="160" cy="96" r="7" fill="#FACC15" />
          <circle cx="160" cy="116" r="8" fill="#FACC15" />
          <rect x="145" y="136" width="30" height="32" rx="8" fill={accent} />
          <rect x="151" y="143" width="18" height="6" rx="2" fill="#070A12" />
        </g>
      )}

      {gameId === 'gravity-pulse' && (
        <g>
          <rect x="145" y="0" width="26" height="58" fill="#111A33" stroke={accent} strokeWidth="2" />
          <rect x="145" y="122" width="26" height="58" fill="#111A33" stroke={accent} strokeWidth="2" />
          <rect x="242" y="0" width="26" height="78" fill="#111A33" stroke={secondary} strokeWidth="2" />
          <rect x="242" y="138" width="26" height="42" fill="#111A33" stroke={secondary} strokeWidth="2" />
          <path d="M24 106 Q72 64 114 90" fill="none" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
          <polygon points="124,90 102,79 107,90 102,101" fill={accent} />
          <circle cx="158" cy="90" r="9" fill="none" stroke={secondary} strokeWidth="2" />
        </g>
      )}

      {gameId === 'hyper-snake-x' && (
        <g>
          <rect x="44" y="26" width="232" height="128" rx="8" fill="#0B1120" stroke={accent} strokeOpacity="0.4" strokeWidth="1.5" />
          <path d="M84 116 H148 V64 H206" fill="none" stroke={accent} strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="206" cy="64" r="8" fill="#6EE7B7" />
          <circle cx="240" cy="64" r="7" fill={secondary} />
          <circle cx="116" cy="116" r="4" fill="#070A12" />
        </g>
      )}

      {gameId === 'starfield-blaster' && (
        <g>
          <circle cx="52" cy="40" r="1.5" fill="#CBD5E1" />
          <circle cx="268" cy="52" r="2" fill="#CBD5E1" />
          <circle cx="212" cy="126" r="1.5" fill="#CBD5E1" />
          <polygon points="160,64 196,38 184,22 136,22 124,38" fill="#3B0764" stroke={secondary} strokeWidth="2" />
          <line x1="160" y1="120" x2="160" y2="74" stroke="#22D3EE" strokeWidth="3" strokeDasharray="8 6" />
          <line x1="150" y1="124" x2="128" y2="78" stroke="#A78BFA" strokeWidth="2" strokeDasharray="6 6" />
          <line x1="170" y1="124" x2="192" y2="78" stroke="#A78BFA" strokeWidth="2" strokeDasharray="6 6" />
          <polygon points="160,124 176,154 160,147 144,154" fill="#22D3EE" />
        </g>
      )}

      {gameId === 'stroop-glitch' && (
        <g>
          <rect x="78" y="24" width="164" height="24" rx="6" fill="#0F172A" stroke={secondary} strokeWidth="1.5" />
          <text x="160" y="40" textAnchor="middle" fill="#E2E8F0" fontSize="10" fontWeight="700" fontFamily="Outfit, sans-serif">
            CLICK THE INK COLOR
          </text>
          <text x="160" y="96" textAnchor="middle" fill={accent} fontSize="34" fontWeight="800" fontFamily="Outfit, sans-serif">
            CYAN
          </text>
          <rect x="52" y="128" width="48" height="24" rx="6" fill="#0F172A" stroke="#06B6D4" strokeWidth="1.8" />
          <rect x="110" y="128" width="48" height="24" rx="6" fill="#0F172A" stroke="#F43F5E" strokeWidth="1.8" />
          <rect x="168" y="128" width="48" height="24" rx="6" fill="#0F172A" stroke="#10B981" strokeWidth="1.8" />
          <rect x="226" y="128" width="48" height="24" rx="6" fill="#0F172A" stroke="#F59E0B" strokeWidth="1.8" />
        </g>
      )}

      {gameId === 'impulse-override' && (
        <g>
          <circle cx="110" cy="90" r="42" fill={accent} fillOpacity="0.18" stroke={accent} strokeWidth="3" />
          <text x="110" y="95" textAnchor="middle" fill="#ECFDF5" fontSize="18" fontWeight="800" fontFamily="Outfit, sans-serif">
            GO!
          </text>
          <circle cx="216" cy="90" r="34" fill={secondary} fillOpacity="0.2" stroke={secondary} strokeWidth="3" />
          <text x="216" y="95" textAnchor="middle" fill="#FFE4E6" fontSize="13" fontWeight="800" fontFamily="Outfit, sans-serif">
            STOP
          </text>
        </g>
      )}

      {gameId === 'phantom-memory' && (
        <g transform="translate(106, 36)">
          {[0, 1, 2].map((r) =>
            [0, 1, 2].map((c) => {
              const lit = (r === 0 && c === 1) || (r === 1 && c === 2) || (r === 2 && c === 0);
              return (
                <rect
                  key={`${r}-${c}`}
                  x={c * 38}
                  y={r * 38}
                  width="32"
                  height="32"
                  rx="6"
                  fill={lit ? accent : '#0F172A'}
                  stroke={lit ? '#E0F2FE' : '#334155'}
                  strokeWidth="1.5"
                />
              );
            })
          )}
        </g>
      )}

      {gameId === 'time-paradox' && (
        <g>
          <circle cx="160" cy="90" r="54" fill="none" stroke={accent} strokeWidth="3" />
          <circle cx="160" cy="90" r="68" fill="none" stroke={secondary} strokeOpacity="0.35" strokeWidth="2" strokeDasharray="6 6" />
          <text x="160" y="88" textAnchor="middle" fill="#F8FAFC" fontSize="22" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            5.00s
          </text>
          <text x="160" y="110" textAnchor="middle" fill={accent} fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">
            ±012 ms
          </text>
        </g>
      )}

      {gameId === 'neon-brick-shatter' && (
        <g>
          {[0, 1, 2, 3, 4, 5].map((c) => (
            <rect key={`r1-${c}`} x={44 + c * 39} y="30" width="34" height="14" rx="3" fill={c === 2 ? '#F59E0B' : '#F43F5E'} />
          ))}
          {[0, 1, 3, 4, 5].map((c) => (
            <rect key={`r2-${c}`} x={44 + c * 39} y="49" width="34" height="14" rx="3" fill={accent} />
          ))}
          <circle cx="144" cy="98" r="6" fill="#F8FAFC" />
          <circle cx="192" cy="112" r="6" fill="#F8FAFC" />
          <rect x="116" y="146" width="88" height="10" rx="5" fill={accent} />
        </g>
      )}

      {gameId === 'particle-sandbox' && (
        <g>
          <circle cx="160" cy="90" r="22" fill="none" stroke={accent} strokeOpacity="0.5" strokeWidth="2" />
          <circle cx="160" cy="90" r="46" fill="none" stroke={secondary} strokeOpacity="0.35" strokeWidth="1.5" />
          {[
            [115, 62, accent],
            [138, 48, '#F59E0B'],
            [194, 58, secondary],
            [212, 92, accent],
            [190, 128, '#8B5CF6'],
            [132, 124, secondary],
            [102, 96, '#10B981'],
            [160, 90, '#F8FAFC'],
          ].map(([cx, cy, col], i) => (
            <circle key={i} cx={cx as number} cy={cy as number} r={i === 7 ? 5 : 3.5} fill={col as string} />
          ))}
        </g>
      )}

      {gameId === 'neon-2048' && (
        <g transform="translate(98, 28)">
          <rect width="124" height="124" rx="10" fill="#0B1120" stroke="#1E293B" strokeWidth="1.5" />
          {[
            { x: 8, y: 8, val: '256', bg: '#7C3AED', fg: '#FFF' },
            { x: 66, y: 8, val: '512', bg: '#C026D3', fg: '#FFF' },
            { x: 8, y: 66, val: '1024', bg: '#DB2777', fg: '#FFF' },
            { x: 66, y: 66, val: '2048', bg: '#F59E0B', fg: '#070A12' },
          ].map((t, i) => (
            <g key={i}>
              <rect x={t.x} y={t.y} width="50" height="50" rx="7" fill={t.bg} />
              <text x={t.x + 25} y={t.y + 30} textAnchor="middle" fill={t.fg} fontSize="14" fontWeight="800" fontFamily="Outfit, sans-serif">
                {t.val}
              </text>
            </g>
          ))}
        </g>
      )}

      {gameId === 'tic-tac-toe-ai' && (
        <g transform="translate(106, 36)">
          <line x1="36" y1="0" x2="36" y2="108" stroke="#334155" strokeWidth="2.5" />
          <line x1="72" y1="0" x2="72" y2="108" stroke="#334155" strokeWidth="2.5" />
          <line x1="0" y1="36" x2="108" y2="36" stroke="#334155" strokeWidth="2.5" />
          <line x1="0" y1="72" x2="108" y2="72" stroke="#334155" strokeWidth="2.5" />
          <line x1="8" y1="8" x2="28" y2="28" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
          <line x1="28" y1="8" x2="8" y2="28" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="54" cy="54" r="11" fill="none" stroke={secondary} strokeWidth="3.5" />
          <line x1="80" y1="80" x2="100" y2="100" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
          <line x1="100" y1="80" x2="80" y2="100" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
        </g>
      )}

      {gameId === 'cyber-minesweeper' && (
        <g transform="translate(96, 32)">
          {[0, 1, 2, 3].map((r) =>
            [0, 1, 2, 3].map((c) => {
              const num = r === 1 && c === 1 ? '2' : r === 1 && c === 2 ? '1' : r === 2 && c === 1 ? '3' : '';
              const flagged = r === 0 && c === 2;
              return (
                <g key={`${r}-${c}`}>
                  <rect
                    x={c * 32}
                    y={r * 29}
                    width="28"
                    height="25"
                    rx="4"
                    fill={num ? '#0B1120' : '#162038'}
                    stroke="#334155"
                    strokeWidth="1"
                  />
                  {num && (
                    <text
                      x={c * 32 + 14}
                      y={r * 29 + 17}
                      textAnchor="middle"
                      fill={num === '3' ? '#F43F5E' : num === '2' ? '#10B981' : '#38BDF8'}
                      fontSize="13"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {num}
                    </text>
                  )}
                  {flagged && <polygon points={`${c * 32 + 10},${r * 29 + 6} ${c * 32 + 22},${r * 29 + 12} ${c * 32 + 10},${r * 29 + 18}`} fill={secondary} />}
                </g>
              );
            })
          )}
        </g>
      )}
    </svg>
  );
};
