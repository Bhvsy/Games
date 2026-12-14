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

      {gameId === 'neon-tetris' && (
        <g transform="translate(106, 20)">
          <rect x="0" y="0" width="108" height="140" rx="6" fill="#0B1120" stroke="#1E293B" strokeWidth="1.5" />
          {/* Falling T-piece */}
          <rect x="38" y="18" width="16" height="16" rx="3" fill="#A855F7" />
          <rect x="20" y="36" width="16" height="16" rx="3" fill="#A855F7" />
          <rect x="38" y="36" width="16" height="16" rx="3" fill="#A855F7" />
          <rect x="56" y="36" width="16" height="16" rx="3" fill="#A855F7" />
          {/* Ghost */}
          <rect x="20" y="96" width="52" height="16" rx="3" fill="none" stroke="#A855F7" strokeOpacity="0.45" strokeDasharray="3 3" />
          {/* Bottom stack */}
          <rect x="4" y="118" width="16" height="16" rx="3" fill={accent} />
          <rect x="22" y="118" width="16" height="16" rx="3" fill={accent} />
          <rect x="40" y="118" width="16" height="16" rx="3" fill="#FACC15" />
          <rect x="58" y="118" width="16" height="16" rx="3" fill="#FACC15" />
          <rect x="76" y="118" width="16" height="16" rx="3" fill="#10B981" />
          <rect x="76" y="100" width="16" height="16" rx="3" fill="#10B981" />
        </g>
      )}

      {gameId === 'cyber-pacman' && (
        <g>
          <rect x="26" y="32" width="268" height="116" rx="12" fill="none" stroke={secondary} strokeOpacity="0.55" strokeWidth="3" />
          <path d="M96 90 L122 72 A30 30 0 1 0 122 108 Z" fill={accent} />
          <circle cx="144" cy="90" r="4.5" fill="#FDE047" />
          <circle cx="168" cy="90" r="4.5" fill="#FDE047" />
          <circle cx="192" cy="90" r="4.5" fill="#FDE047" />
          <path d="M214 106 V86 A16 16 0 0 1 246 86 V106 L238 99 L230 106 L222 99 Z" fill="#F43F5E" />
          <circle cx="224" cy="84" r="3" fill="#FFF" />
          <circle cx="236" cy="84" r="3" fill="#FFF" />
        </g>
      )}

      {gameId === 'neon-chess-mini' && (
        <g transform="translate(96, 26)">
          {[0, 1, 2, 3].map((r) =>
            [0, 1, 2, 3].map((c) => (
              <rect
                key={`${r}-${c}`}
                x={c * 32}
                y={r * 32}
                width="32"
                height="32"
                fill={(r + c) % 2 === 0 ? '#1E293B' : '#0F172A'}
              />
            ))
          )}
          <rect x="0" y="0" width="128" height="128" fill="none" stroke={accent} strokeOpacity="0.55" strokeWidth="2" />
          <text x="48" y="55" textAnchor="middle" fill={secondary} fontSize="26" fontFamily="serif">♛</text>
          <text x="80" y="88" textAnchor="middle" fill={accent} fontSize="26" fontFamily="serif">♔</text>
          <circle cx="80" cy="48" r="5" fill="#34D399" />
        </g>
      )}

      {gameId === 'neon-wordle' && (
        <g transform="translate(82, 34)">
          {[
            ['C', '#059669'], ['Y', '#1E293B'], ['B', '#D97706'], ['E', '#059669'], ['R', '#1E293B'],
            ['N', '#059669'], ['E', '#059669'], ['O', '#059669'], ['N', '#059669'], ['S', '#059669'],
          ].map(([ch, bg], idx) => {
            const col = idx % 5;
            const row = Math.floor(idx / 5);
            return (
              <g key={idx}>
                <rect x={col * 32} y={row * 34 + 20} width="28" height="28" rx="5" fill={bg} stroke="rgba(255,255,255,0.2)" />
                <text x={col * 32 + 14} y={row * 34 + 39} textAnchor="middle" fill="#FFF" fontSize="14" fontWeight="800" fontFamily="Outfit, sans-serif">
                  {ch}
                </text>
              </g>
            );
          })}
        </g>
      )}

      {gameId === 'dino-sprint' && (
        <g>
          <line x1="20" y1="138" x2="300" y2="138" stroke={accent} strokeWidth="2.5" />
          <rect x="64" y="84" width="24" height="30" rx="5" fill={accent} />
          <rect x="76" y="72" width="22" height="16" rx="4" fill={accent} />
          <circle cx="91" cy="78" r="2.2" fill="#070A12" />
          <rect x="68" y="114" width="6" height="14" rx="2" fill={accent} />
          <rect x="80" y="114" width="6" height="14" rx="2" fill={accent} />
          <rect x="196" y="102" width="12" height="36" rx="3" fill={secondary} />
          <rect x="188" y="112" width="8" height="12" rx="2" fill={secondary} />
          <rect x="208" y="108" width="8" height="12" rx="2" fill={secondary} />
          <polygon points="244,58 268,66 244,74" fill="#A78BFA" />
        </g>
      )}

      {gameId === 'sudoku-neon' && (
        <g transform="translate(96, 26)">
          <rect width="128" height="128" rx="6" fill="#0B1120" stroke={accent} strokeWidth="2" />
          <line x1="42.6" y1="0" x2="42.6" y2="128" stroke={accent} strokeOpacity="0.55" strokeWidth="2" />
          <line x1="85.3" y1="0" x2="85.3" y2="128" stroke={accent} strokeOpacity="0.55" strokeWidth="2" />
          <line x1="0" y1="42.6" x2="128" y2="42.6" stroke={accent} strokeOpacity="0.55" strokeWidth="2" />
          <line x1="0" y1="85.3" x2="128" y2="85.3" stroke={accent} strokeOpacity="0.55" strokeWidth="2" />
          <text x="21" y="28" textAnchor="middle" fill="#E2E8F0" fontSize="18" fontWeight="700" fontFamily="JetBrains Mono, monospace">5</text>
          <text x="64" y="28" textAnchor="middle" fill={accent} fontSize="18" fontWeight="700" fontFamily="JetBrains Mono, monospace">9</text>
          <text x="106" y="70" textAnchor="middle" fill="#E2E8F0" fontSize="18" fontWeight="700" fontFamily="JetBrains Mono, monospace">3</text>
          <text x="64" y="112" textAnchor="middle" fill={secondary} fontSize="18" fontWeight="700" fontFamily="JetBrains Mono, monospace">7</text>
        </g>
      )}

      {gameId === 'neon-solitaire' && (
        <g transform="translate(88, 34)">
          <rect x="0" y="12" width="54" height="78" rx="7" fill="#0F172A" stroke={accent} strokeWidth="2" />
          <text x="12" y="30" fill="#E2E8F0" fontSize="13" fontWeight="700" fontFamily="JetBrains Mono, monospace">A♠</text>
          <text x="27" y="62" textAnchor="middle" fill="#E2E8F0" fontSize="24" fontFamily="serif">♠</text>
          <rect x="44" y="24" width="54" height="78" rx="7" fill="#0F172A" stroke={secondary} strokeWidth="2" />
          <text x="56" y="42" fill="#FB7185" fontSize="13" fontWeight="700" fontFamily="JetBrains Mono, monospace">K♥</text>
          <text x="71" y="74" textAnchor="middle" fill="#FB7185" fontSize="24" fontFamily="serif">♥</text>
          <rect x="88" y="36" width="54" height="78" rx="7" fill="#0F172A" stroke="#34D399" strokeWidth="2" />
          <text x="100" y="54" fill="#E2E8F0" fontSize="13" fontWeight="700" fontFamily="JetBrains Mono, monospace">Q♣</text>
          <text x="115" y="86" textAnchor="middle" fill="#E2E8F0" fontSize="24" fontFamily="serif">♣</text>
        </g>
      )}

      {gameId === 'fruit-slicer' && (
        <g>
          <circle cx="116" cy="96" r="24" fill={accent} />
          <circle cx="206" cy="78" r="22" fill={secondary} />
          <circle cx="164" cy="126" r="18" fill="#FACC15" />
          <path d="M52 142 Q158 76 276 42" fill="none" stroke="#E0F2FE" strokeWidth="5" strokeLinecap="round" />
          <path d="M52 142 Q158 76 276 42" fill="none" stroke={accent} strokeWidth="10" strokeOpacity="0.3" strokeLinecap="round" />
        </g>
      )}

      {gameId === 'neon-pong' && (
        <g>
          <line x1="160" y1="18" x2="160" y2="162" stroke="#334155" strokeWidth="2" strokeDasharray="7 7" />
          <rect x="34" y="58" width="10" height="58" rx="5" fill={accent} />
          <rect x="276" y="70" width="10" height="58" rx="5" fill={secondary} />
          <line x1="88" y1="106" x2="178" y2="74" stroke={accent} strokeOpacity="0.4" strokeWidth="4" />
          <circle cx="182" cy="72" r="8" fill="#F8FAFC" />
        </g>
      )}

      {gameId === 'space-invaders' && (
        <g>
          {[0, 1, 2, 3, 4].map((c) => (
            <g key={c} transform={`translate(${66 + c * 40}, 34)`}>
              <rect x="4" y="0" width="20" height="14" rx="3" fill={c % 2 === 0 ? accent : secondary} />
              <rect x="0" y="6" width="28" height="6" rx="2" fill={c % 2 === 0 ? accent : secondary} />
              <rect x="8" y="4" width="3" height="3" fill="#070A12" />
              <rect x="17" y="4" width="3" height="3" fill="#070A12" />
            </g>
          ))}
          <rect x="78" y="114" width="36" height="12" rx="4" fill="#34D399" />
          <rect x="206" y="114" width="36" height="12" rx="4" fill="#34D399" />
          <line x1="160" y1="136" x2="160" y2="72" stroke="#38BDF8" strokeWidth="3" strokeDasharray="8 6" />
          <polygon points="160,136 176,156 144,156" fill="#22D3EE" />
        </g>
      )}

      {gameId === 'crossy-neon' && (
        <g>
          <rect x="0" y="44" width="320" height="32" fill="#1E293B" />
          <rect x="0" y="96" width="320" height="32" fill="#0E7490" fillOpacity="0.35" />
          <rect x="52" y="50" width="52" height="20" rx="5" fill={secondary} />
          <rect x="204" y="50" width="58" height="20" rx="5" fill="#F59E0B" />
          <rect x="112" y="102" width="76" height="20" rx="5" fill="#78350F" stroke="#F59E0B" strokeWidth="1.5" />
          <rect x="148" y="138" width="24" height="24" rx="6" fill={accent} />
        </g>
      )}

      {gameId === 'stack-tower' && (
        <g>
          <rect x="82" y="132" width="156" height="18" rx="4" fill="#0EA5E9" />
          <rect x="94" y="110" width="132" height="18" rx="4" fill="#22D3EE" />
          <rect x="106" y="88" width="108" height="18" rx="4" fill="#34D399" />
          <rect x="116" y="66" width="88" height="18" rx="4" fill="#A78BFA" />
          <rect x="144" y="44" width="88" height="18" rx="4" fill="#F472B6" />
        </g>
      )}

      {gameId === 'connect-four' && (
        <g transform="translate(88, 30)">
          <rect width="144" height="120" rx="10" fill="#13203D" stroke={accent} strokeWidth="2" />
          {[0, 1, 2, 3].map((r) =>
            [0, 1, 2, 3, 4].map((c) => {
              const fill =
                (r === 3 && c === 1) || (r === 2 && c === 2) || (r === 1 && c === 3) || (r === 0 && c === 4)
                  ? accent
                  : (r === 3 && (c === 2 || c === 3)) || (r === 2 && c === 3)
                  ? secondary
                  : '#070A12';
              return <circle key={`${r}-${c}`} cx={18 + c * 27} cy={18 + r * 28} r="10" fill={fill} />;
            })
          )}
        </g>
      )}

      {gameId === 'bubble-burst' && (
        <g>
          {[
            [110, 44, '#22D3EE'], [142, 44, '#22D3EE'], [174, 44, '#F472B6'], [206, 44, '#34D399'],
            [126, 72, '#22D3EE'], [158, 72, '#F472B6'], [190, 72, '#FACC15'],
          ].map(([cx, cy, col], idx) => (
            <circle key={idx} cx={cx as number} cy={cy as number} r="15" fill={col as string} />
          ))}
          <line x1="160" y1="150" x2="128" y2="86" stroke="#67E8F9" strokeWidth="2" strokeDasharray="5 5" />
          <circle cx="160" cy="150" r="14" fill="#22D3EE" />
        </g>
      )}

      {gameId === 'asteroid-drift' && (
        <g>
          <polygon points="82,48 110,38 124,62 104,84 74,72" fill="none" stroke={secondary} strokeWidth="2.5" />
          <polygon points="212,56 244,48 256,78 232,100 202,86" fill="none" stroke="#94A3B8" strokeWidth="2.5" />
          <polygon points="160,82 174,116 160,108 146,116" fill="none" stroke={accent} strokeWidth="2.5" />
          <circle cx="160" cy="64" r="3" fill="#67E8F9" />
          <circle cx="160" cy="48" r="3" fill="#67E8F9" />
        </g>
      )}

      {gameId === 'helix-jump' && (
        <g>
          <rect x="144" y="16" width="32" height="148" rx="6" fill="#1E293B" />
          <ellipse cx="160" cy="68" rx="78" ry="20" fill="none" stroke={accent} strokeWidth="10" strokeDasharray="175 60" />
          <ellipse cx="160" cy="116" rx="78" ry="20" fill="none" stroke={secondary} strokeWidth="10" strokeDasharray="155 75" />
          <circle cx="160" cy="42" r="10" fill="#FDE047" />
        </g>
      )}

      {gameId === 'simon-pulse' && (
        <g transform="translate(106, 34)">
          <rect x="0" y="0" width="50" height="50" rx="12" fill="#22D3EE" />
          <rect x="58" y="0" width="50" height="50" rx="12" fill="#F472B6" fillOpacity="0.45" stroke="#F472B6" strokeWidth="2" />
          <rect x="0" y="58" width="50" height="50" rx="12" fill="#34D399" fillOpacity="0.45" stroke="#34D399" strokeWidth="2" />
          <rect x="58" y="58" width="50" height="50" rx="12" fill="#FBBF24" fillOpacity="0.45" stroke="#FBBF24" strokeWidth="2" />
        </g>
      )}

      {gameId === 'whack-a-glitch' && (
        <g transform="translate(96, 26)">
          {[0, 1, 2].map((r) =>
            [0, 1, 2].map((c) => (
              <g key={`${r}-${c}`}>
                <rect x={c * 44} y={r * 44} width="38" height="38" rx="9" fill="#0F172A" stroke="#334155" strokeWidth="1.5" />
                {r === 0 && c === 1 && <circle cx={c * 44 + 19} cy={r * 44 + 19} r="12" fill={accent} />}
                {r === 1 && c === 2 && <circle cx={c * 44 + 19} cy={r * 44 + 19} r="12" fill="#FACC15" />}
                {r === 2 && c === 0 && <circle cx={c * 44 + 19} cy={r * 44 + 19} r="12" fill="#F43F5E" />}
              </g>
            ))
          )}
        </g>
      )}

      {gameId === 'memory-match' && (
        <g transform="translate(92, 34)">
          {[0, 1, 2, 3].map((i) => {
            const x = (i % 2) * 72;
            const y = Math.floor(i / 2) * 58;
            const matched = i === 0 || i === 3;
            return (
              <g key={i}>
                <rect x={x} y={y} width="60" height="48" rx="9" fill={matched ? '#13203D' : '#0F172A'} stroke={matched ? accent : '#334155'} strokeWidth="2" />
                <text x={x + 30} y={y + 30} textAnchor="middle" fill={matched ? accent : '#475569'} fontSize="20" fontWeight="700">
                  {matched ? '★' : '?'}
                </text>
              </g>
            );
          })}
        </g>
      )}

      {gameId === 'reaction-f1' && (
        <g>
          <rect x="48" y="48" width="224" height="62" rx="12" fill="#0F172A" stroke="#334155" strokeWidth="2" />
          {[0, 1, 2, 3, 4].map((i) => (
            <circle key={i} cx={78 + i * 41} cy="79" r="13" fill={i < 4 ? '#F43F5E' : '#1E293B'} />
          ))}
          <text x="160" y="142" textAnchor="middle" fill="#34D399" fontSize="14" fontWeight="800" fontFamily="JetBrains Mono, monospace">
            LIGHTS OUT · 188ms
          </text>
        </g>
      )}
    </svg>
  );
};
