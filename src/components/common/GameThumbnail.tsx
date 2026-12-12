import { useState } from 'react';
import { Gamepad2 } from 'lucide-react';

interface GameThumbnailProps {
  slug: string;
  title: string;
  thumbnailUrl?: string;
  className?: string;
}

function SvgPreview({ slug }: { slug: string }) {
  switch (slug) {
    case 'snake':
      return (
        <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden="true">
          <rect width="320" height="240" fill="#0B1221" />
          <g stroke="#1E293B" strokeWidth="1">
            {[40, 80, 120, 160, 200, 240, 280].map((x) => (
              <line key={x} x1={x} y1="0" x2={x} y2="240" />
            ))}
            {[40, 80, 120, 160, 200].map((y) => (
              <line key={y} x1="0" y1={y} x2="320" y2={y} />
            ))}
          </g>
          <rect x="64" y="124" width="32" height="32" rx="6" fill="#10B981" opacity="0.55" />
          <rect x="104" y="124" width="32" height="32" rx="6" fill="#10B981" opacity="0.72" />
          <rect x="144" y="124" width="32" height="32" rx="6" fill="#10B981" opacity="0.88" />
          <rect x="144" y="84" width="32" height="32" rx="6" fill="#34D399" />
          <circle cx="260" cy="100" r="14" fill="#F59E0B" />
        </svg>
      );
    case 'puzzle-2048':
      return (
        <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden="true">
          <rect width="320" height="240" fill="#0F172A" />
          <rect x="60" y="20" width="200" height="200" rx="14" fill="#1E293B" />
          {[
            { x: 74, y: 34, c: '#334155', t: '16', tc: '#E2E8F0' },
            { x: 164, y: 34, c: '#2563EB', t: '128', tc: '#FFFFFF' },
            { x: 74, y: 124, c: '#6366F1', t: '512', tc: '#FFFFFF' },
            { x: 164, y: 124, c: '#F59E0B', t: '2048', tc: '#0F172A' },
          ].map((tile) => (
            <g key={tile.t}>
              <rect x={tile.x} y={tile.y} width="82" height="82" rx="10" fill={tile.c} />
              <text
                x={tile.x + 41}
                y={tile.y + 49}
                textAnchor="middle"
                fill={tile.tc}
                fontSize="22"
                fontWeight="700"
                fontFamily="Outfit, sans-serif"
              >
                {tile.t}
              </text>
            </g>
          ))}
        </svg>
      );
    case 'tic-tac-toe':
      return (
        <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden="true">
          <rect width="320" height="240" fill="#0B1324" />
          <g stroke="#334155" strokeWidth="4" strokeLinecap="round">
            <line x1="125" y1="35" x2="125" y2="205" />
            <line x1="195" y1="35" x2="195" y2="205" />
            <line x1="65" y1="92" x2="255" y2="92" />
            <line x1="65" y1="148" x2="255" y2="148" />
          </g>
          <path d="M82 50 L108 76 M108 50 L82 76" stroke="#38BDF8" strokeWidth="5" strokeLinecap="round" />
          <path d="M147 107 L173 133 M173 107 L147 133" stroke="#38BDF8" strokeWidth="5" strokeLinecap="round" />
          <path d="M212 164 L238 190 M238 164 L212 190" stroke="#38BDF8" strokeWidth="5" strokeLinecap="round" />
          <circle cx="225" cy="63" r="14" fill="none" stroke="#F43F5E" strokeWidth="5" />
          <circle cx="95" cy="177" r="14" fill="none" stroke="#F43F5E" strokeWidth="5" />
        </svg>
      );
    case 'minesweeper':
      return (
        <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden="true">
          <rect width="320" height="240" fill="#0D1426" />
          {[0, 1, 2, 3].map((r) =>
            [0, 1, 2, 3, 4].map((c) => {
              const x = 60 + c * 42;
              const y = 38 + r * 42;
              const revealed = (r + c) % 3 !== 0;
              return (
                <rect
                  key={`${r}-${c}`}
                  x={x}
                  y={y}
                  width="36"
                  height="36"
                  rx="6"
                  fill={revealed ? '#1E293B' : '#334155'}
                  stroke="#475569"
                  strokeWidth="1"
                />
              );
            }),
          )}
          <text x="120" y="104" textAnchor="middle" fill="#38BDF8" fontSize="18" fontWeight="700">1</text>
          <text x="162" y="104" textAnchor="middle" fill="#10B981" fontSize="18" fontWeight="700">2</text>
          <path d="M201 128 L201 152 M201 128 L216 135 L201 142" stroke="#F43F5E" strokeWidth="3" fill="#F43F5E" />
        </svg>
      );
    case 'memory-match':
      return (
        <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden="true">
          <rect width="320" height="240" fill="#0B1120" />
          {[
            { x: 52, y: 36, flipped: true, sym: '◆', color: '#38BDF8' },
            { x: 128, y: 36, flipped: false, sym: '', color: '#334155' },
            { x: 204, y: 36, flipped: true, sym: '◆', color: '#38BDF8' },
            { x: 52, y: 128, flipped: false, sym: '', color: '#334155' },
            { x: 128, y: 128, flipped: true, sym: '▲', color: '#A78BFA' },
            { x: 204, y: 128, flipped: false, sym: '', color: '#334155' },
          ].map((card, i) => (
            <g key={i}>
              <rect
                x={card.x}
                y={card.y}
                width="64"
                height="78"
                rx="10"
                fill={card.flipped ? '#1E293B' : '#172554'}
                stroke={card.flipped ? card.color : '#3B82F6'}
                strokeWidth="2"
              />
              {card.flipped && (
                <text x={card.x + 32} y={card.y + 48} textAnchor="middle" fill={card.color} fontSize="26">
                  {card.sym}
                </text>
              )}
            </g>
          ))}
        </svg>
      );
    case 'flappy-sky':
      return (
        <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden="true">
          <rect width="320" height="240" fill="#081426" />
          <rect x="120" y="0" width="38" height="80" rx="4" fill="#10B981" />
          <rect x="120" y="155" width="38" height="85" rx="4" fill="#10B981" />
          <rect x="230" y="0" width="38" height="105" rx="4" fill="#059669" />
          <rect x="230" y="180" width="38" height="60" rx="4" fill="#059669" />
          <circle cx="76" cy="116" r="14" fill="#F59E0B" />
          <polygon points="88,113 100,118 88,123" fill="#FB7185" />
        </svg>
      );
    case 'rock-paper-scissors':
      return (
        <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden="true">
          <rect width="320" height="240" fill="#0C1324" />
          <circle cx="84" cy="120" r="32" fill="#1E293B" stroke="#6366F1" strokeWidth="2.5" />
          <rect x="128" y="88" width="64" height="64" rx="12" fill="#1E293B" stroke="#38BDF8" strokeWidth="2.5" />
          <polygon points="236,86 268,150 204,150" fill="#1E293B" stroke="#F59E0B" strokeWidth="2.5" />
        </svg>
      );
    case 'bubble-shooter':
      return (
        <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden="true">
          <rect width="320" height="240" fill="#091020" />
          {[
            { cx: 88, cy: 52, c: '#38BDF8' },
            { cx: 124, cy: 52, c: '#38BDF8' },
            { cx: 160, cy: 52, c: '#A855F7' },
            { cx: 196, cy: 52, c: '#A855F7' },
            { cx: 232, cy: 52, c: '#10B981' },
            { cx: 106, cy: 84, c: '#38BDF8' },
            { cx: 142, cy: 84, c: '#F59E0B' },
            { cx: 178, cy: 84, c: '#A855F7' },
            { cx: 214, cy: 84, c: '#10B981' },
          ].map((b, idx) => (
            <circle key={idx} cx={b.cx} cy={b.cy} r="16" fill={b.c} opacity="0.9" />
          ))}
          <line x1="160" y1="205" x2="115" y2="112" stroke="#64748B" strokeDasharray="5 5" strokeWidth="2" />
          <circle cx="160" cy="206" r="16" fill="#38BDF8" />
        </svg>
      );
    case 'whack-a-mole':
      return (
        <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden="true">
          <rect width="320" height="240" fill="#0B1322" />
          {[75, 160, 245].map((cx, i) => (
            <g key={cx}>
              <ellipse cx={cx} cy="165" rx="34" ry="12" fill="#1E293B" stroke="#334155" strokeWidth="2" />
              {i === 1 && (
                <>
                  <rect x={cx - 20} y="102" width="40" height="58" rx="20" fill="#F59E0B" />
                  <circle cx={cx - 7} cy="122" r="3" fill="#0F172A" />
                  <circle cx={cx + 7} cy="122" r="3" fill="#0F172A" />
                </>
              )}
            </g>
          ))}
        </svg>
      );
    case 'pong':
      return (
        <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden="true">
          <rect width="320" height="240" fill="#070B14" />
          <line x1="160" y1="16" x2="160" y2="224" stroke="#334155" strokeWidth="3" strokeDasharray="8 8" />
          <rect x="28" y="64" width="12" height="68" rx="6" fill="#38BDF8" />
          <rect x="280" y="104" width="12" height="68" rx="6" fill="#818CF8" />
          <circle cx="182" cy="112" r="9" fill="#F8FAFC" />
        </svg>
      );
    case 'typing-speed':
      return (
        <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden="true">
          <rect width="320" height="240" fill="#0B1220" />
          <rect x="36" y="48" width="248" height="144" rx="12" fill="#111A2E" stroke="#1E293B" strokeWidth="2" />
          <text x="58" y="104" fill="#38BDF8" fontSize="22" fontFamily="JetBrains Mono, monospace">
            speed: 112 wpm
          </text>
          <rect x="58" y="128" width="120" height="10" rx="5" fill="#10B981" />
          <rect x="184" y="128" width="76" height="10" rx="5" fill="#334155" />
        </svg>
      );
    default:
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#0F172A]">
          <Gamepad2 className="h-10 w-10 text-indigo-400" />
        </div>
      );
  }
}

export function GameThumbnail({ slug, title, thumbnailUrl, className = '' }: GameThumbnailProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (thumbnailUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-[#0F172A] ${className}`}>
        <img
          src={thumbnailUrl}
          alt={title}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#0F172A] ${className}`}>
      <SvgPreview slug={slug} />
    </div>
  );
}
