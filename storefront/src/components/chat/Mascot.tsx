import { useId } from 'react';

export type Mood = 'idle' | 'happy' | 'thinking' | 'talking' | 'sorry';

const INK = '#2B1712';

/**
 * The chat's own character: a little shop helper made of see-through cherry jelly, inside a clear jelly bubble.
 * The bubble has no solid background, so the page shows through; the face stays opaque enough to read on any photo.
 * Blinks and breathes when idle; `mood` changes the eyes, brows and mouth. Movement is CSS (globals.css, "mascot-*")
 * and stops for people who prefer reduced motion. Decorative, so hidden from screen readers.
 */
export function Mascot({ mood = 'idle', still, className }: { mood?: Mood; still?: boolean; className?: string }) {
  const id = useId();
  const closed = mood === 'happy';
  return (
    <svg viewBox="0 0 100 100" aria-hidden data-mood={mood} className={`mascot ${still ? 'mascot-still ' : ''}${className ?? ''}`}>
      <defs>
        <clipPath id={`${id}c`}><circle cx="50" cy="50" r="50" /></clipPath>
        <radialGradient id={`${id}b`} cx="50%" cy="42%" r="58%">
          <stop offset="0" stopColor="#FFF" stopOpacity="0.1" />
          <stop offset="0.72" stopColor="#FFC9CF" stopOpacity="0.28" />
          <stop offset="1" stopColor="#F0909C" stopOpacity="0.34" />
        </radialGradient>
        <linearGradient id={`${id}h`} x1="0" y1="0" x2="0.25" y2="1">
          <stop offset="0" stopColor="#F2798A" stopOpacity="0.92" />
          <stop offset="0.5" stopColor="#C92A40" stopOpacity="0.86" />
          <stop offset="1" stopColor="#F08A97" stopOpacity="0.62" />
        </linearGradient>
        <radialGradient id={`${id}s`} cx="50%" cy="38%" r="70%">
          <stop offset="0" stopColor="#FFF6F1" stopOpacity="0.97" />
          <stop offset="1" stopColor="#FFC4C0" stopOpacity="0.9" />
        </radialGradient>
        <linearGradient id={`${id}e`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3A1712" />
          <stop offset="0.55" stopColor="#8E3B22" />
          <stop offset="1" stopColor="#E09A55" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${id}c)`}>
        <circle cx="50" cy="50" r="50" fill={`url(#${id}b)`} />
        <g className="mascot-body">
          {/* shoulders and apron */}
          <path d="M18 104c1-15 13-21 32-21s31 6 32 21z" fill="#FFF" fillOpacity="0.72" />
          <path d="M34 104V88c5 4 27 4 32 0v16z" fill="#C92A40" fillOpacity="0.8" />
          <path d="M43 78h14v8c0 5-14 5-14 0z" fill="#FFC4C0" fillOpacity="0.9" />
          <g className="mascot-head">
            {/* back hair */}
            <path d="M50 9C24 9 13 28 14 50c0 14 2 26 8 31 5 3 9-1 10-5h36c1 4 5 8 10 5 6-5 8-17 8-31C87 28 76 9 50 9z" fill={`url(#${id}h)`} />
            {/* face */}
            <path d="M25 48c0-17 10-25 25-25s25 8 25 25c0 18-12 31-25 31S25 66 25 48z" fill={`url(#${id}s)`} />
            <ellipse cx="32" cy="63" rx="5" ry="2.8" fill="#F59A8B" opacity="0.65" />
            <ellipse cx="68" cy="63" rx="5" ry="2.8" fill="#F59A8B" opacity="0.65" />

            {closed ? (
              <g fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round">
                <path d="M32 55c2-6 9-6 11 0" />
                <path d="M57 55c2-6 9-6 11 0" />
              </g>
            ) : (
              <g className="mascot-eyes">
                {[37.5, 62.5].map((x) => (
                  <g key={x}>
                    <ellipse cx={x} cy="54" rx="6.4" ry="8" fill="#fff" />
                    <g className="mascot-look">
                      <ellipse cx={x} cy="54.4" rx="5.3" ry="7.2" fill={`url(#${id}e)`} />
                      <circle cx={x - 1.8} cy="51" r="2.1" fill="#fff" />
                      <circle cx={x + 2} cy="57.6" r="1.1" fill="#fff" opacity="0.9" />
                    </g>
                    <path d={`M${x - 7.4} 50.4c2-6 12.8-6 14.8 0`} fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
                  </g>
                ))}
              </g>
            )}

            <g fill="none" stroke="#8E1B2C" strokeWidth="1.7" strokeLinecap="round">
              <path d={mood === 'sorry' ? 'M32 42.5l8-3' : mood === 'thinking' ? 'M32 40c3-2 6-2 8-1' : 'M32 41c3-2 6-2 8-.6'} />
              <path d={mood === 'sorry' ? 'M68 42.5l-8-3' : mood === 'thinking' ? 'M68 37.5c-3-2-6-2-8-.6' : 'M68 41c-3-2-6-2-8-.6'} />
            </g>

            {mood === 'talking' ? (
              <path className="mascot-talk" d="M45 66.5h10c0 8-10 8-10 0z" fill="#9C2A26" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
            ) : mood === 'happy' ? (
              <path d="M43.5 65.5h13c0 9.5-13 9.5-13 0z" fill="#9C2A26" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
            ) : mood === 'thinking' ? (
              <ellipse cx="51" cy="69" rx="2.3" ry="2" fill="#9C2A26" stroke={INK} strokeWidth="1.2" />
            ) : (
              <path d={mood === 'sorry' ? 'M45.5 70.5c2.5-3 6.5-3 9 0' : 'M45 67.5c2.5 3.4 7.500 3.400 10 0'} fill="none" stroke={INK} strokeWidth="1.9" strokeLinecap="round" />
            )}

            {/* fringe, headband and bow */}
            <path d="M22 50c-1-22 10-34 28-34s29 12 28 34c-3-5-5-9-6-14-3 3-6 4-10 4 1-2 2-4 2-6-6 5-15 7-25 6 2-2 3-3 4-5-8 3-15 7-21 15z" fill={`url(#${id}h)`} />
            <path d="M17 34C23 17 35 10 50 10s27 7 33 24" fill="none" stroke="#8E1012" strokeOpacity="0.85" strokeWidth="4.5" />
            {/* wet shine on the jelly hair */}
            <g fill="none" stroke="#fff" strokeLinecap="round">
              <path d="M25 37c3-7 8-11 14-13" strokeWidth="3.4" opacity="0.75" />
              <path d="M44 22.500l2-.4" strokeWidth="3.4" opacity="0.75" />
              <path d="M19 58c-.5 6 0 11 2 15" strokeWidth="2.2" opacity="0.5" />
            </g>
            <g className="mascot-bow">
              <path d="M73 18c-7-7-13-6-13 0s6 8 13 3c5 6 12 7 13 1s-6-9-13-4z" fill="#B3181B" stroke="#6A0B0D" strokeWidth="1.2" strokeLinejoin="round" />
              <circle cx="73" cy="19.500" r="3.200" fill="#CDA76C" />
            </g>
          </g>
        </g>
        {mood === 'thinking' && (
          <g fill="#8E1012">
            {[80, 87, 94].map((x, i) => <circle key={x} className="mascot-dot" style={{ animationDelay: `${i * 0.18}s` }} cx={x - 6} cy={48 - i * 5} r={1.8 + i * 0.5} />)}
          </g>
        )}
      </g>
      {/* the bubble's highlights; no outline, so it melts into the page */}
      <path d="M12 36C16 23 25 14 36 9.500" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.9" />
      <circle cx="9.800" cy="44" r="2.100" fill="#fff" opacity="0.9" />
      <path d="M66 93c9-3 17-9 22-17" fill="none" stroke="#fff" strokeWidth="2.400" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}
