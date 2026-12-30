'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Scroll-driven dot vortex: rings of dots swirl open from the centre while a line
 * of words appears word by word, then the dots fold down into one dotted line.
 */
const WORDS = ['Furniture', 'made', 'in', 'Salem,', 'made', 'for', 'your', 'home.'];
const RINGS = 16;
const COLOURS = ['#f3e7cf', '#e0bd7a', '#c49a52', '#ffffff', '#b8323a'];

type Dot = { ring: number; a: number; c: string; s: number; ph: number };

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const easeIO = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function DotVortex() {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [shown, setShown] = useState(0);
  const [folded, setFolded] = useState(false);

  useEffect(() => {
    const el = wrap.current;
    const cv = canvas.current;
    if (!el || !cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const dots: Dot[] = [];
    for (let i = 0; i < RINGS; i++) {
      const n = 22 + i * 5;
      for (let j = 0; j < n; j++) {
        dots.push({ ring: i, a: (j / n) * Math.PI * 2, c: COLOURS[(i * 7 + j * 3) % COLOURS.length], s: 1 + ((i + j) % 3) * 0.45, ph: (i * 13 + j * 7) % 100 });
      }
    }

    let w = 0, h = 0, dpr = 1, raf = 0, visible = false, lastShown = -1, lastFold = false;
    const size = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(cv);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(tick);
    });
    io.observe(el);

    function progress() {
      if (reduced) return 0.62;
      const r = el!.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      return total > 0 ? clamp(-r.top / total) : 0.62;
    }

    function tick(t: number) {
      raf = 0;
      if (!visible) return;
      const p = progress();
      const open = ease(clamp(p / 0.4));          // 0 → 0.4: rings swirl open
      const fold = easeIO(clamp((p - 0.68) / 0.27)); // 0.68 → 0.95: fold into a line
      const words = Math.round(clamp((p - 0.12) / 0.45) * WORDS.length);
      if (words !== lastShown) { lastShown = words; setShown(words); }
      if ((fold > 0.5) !== lastFold) { lastFold = fold > 0.5; setFolded(lastFold); }

      const cx = w / 2, cy = h / 2;
      const base = Math.min(w, h);
      const inner = base * 0.17, gap = base * 0.028;
      const dotScale = clamp(base / 420, 1, 2.1);
      const time = reduced ? 0 : t / 1000;
      const spin = (1 - open) * 2.4 + time * 0.05;
      const lineY = cy + Math.max(base * 0.1, 78), lineHalf = Math.min(w * 0.36, 260);

      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx!.clearRect(0, 0, w, h);
      for (const d of dots) {
        const k = d.ring / (RINGS - 1);
        const ringOpen = ease(clamp(open * 1.25 - k * 0.25));
        const ang = d.a + d.ring * 0.22 + spin * (1 - k * 0.6);
        const rad = (inner + d.ring * gap) * (0.15 + 0.85 * ringOpen);
        let x = cx + Math.cos(ang) * rad;
        let y = cy + Math.sin(ang) * rad;
        // Folding: inner rings land on the line, outer rings fade away.
        if (fold > 0) {
          const lx = cx + (((d.a / (Math.PI * 2)) * 2 - 1)) * lineHalf;
          const keep = d.ring < 2;
          x += (lx - x) * fold;
          y += (lineY - y) * fold * (keep ? 1 : 0.6);
        }
        const wave = 0.55 + 0.45 * Math.sin(time * 1.6 - d.ring * 0.55 + d.ph * 0.06);
        let alpha = ringOpen * (0.35 + 0.65 * wave) * (1 - k * 0.3);
        // A bright pulse travels outward through the rings.
        const pulse = Math.max(0, 1 - Math.abs(((time * 0.35) % 1.4) - k) * 6);
        alpha = Math.min(1, alpha + pulse * 0.5 * ringOpen);
        if (fold > 0) alpha *= d.ring < 2 ? 1 : 1 - fold;
        if (alpha < 0.02) continue;
        ctx!.globalAlpha = alpha;
        ctx!.fillStyle = fold > 0.5 && d.ring < 2 ? '#e0bd7a' : pulse > 0.5 ? '#ffffff' : d.c;
        ctx!.beginPath();
        ctx!.arc(x, y, dotScale * d.s * (0.8 + 0.5 * k) * (1 + pulse * 0.35) * (fold > 0 && d.ring < 2 ? 1 - fold * 0.35 : 1), 0, Math.PI * 2);
        ctx!.fill();
      }
      ctx!.globalAlpha = 1;
      if (!reduced) raf = requestAnimationFrame(tick);
    }

    const onScroll = () => { if (visible && !raf) raf = requestAnimationFrame(tick); };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <section ref={wrap} aria-label="Furniture made in Salem, made for your home" className="relative h-[240vh] bg-[#0d0b09] motion-reduce:h-auto">
      <div className="sticky top-0 grid h-[100svh] place-items-center overflow-hidden motion-reduce:static">
        <canvas ref={canvas} aria-hidden className="absolute inset-0 h-full w-full" />
        <p className="relative z-10 max-w-[15rem] text-center font-display text-[1.35rem] leading-snug text-white sm:max-w-[18rem] sm:text-[1.7rem]">
          {WORDS.map((word, i) => (
            <span
              key={i}
              className="inline-block transition-[opacity,filter,color,translate] duration-700 ease-out motion-reduce:transition-none"
              style={{
                opacity: i < shown ? 1 : 0,
                filter: i < shown ? 'blur(0)' : 'blur(8px)',
                translate: i < shown ? '0 0' : '0 0.4em',
                color: i < shown - 1 || folded ? '#ffffff' : '#e0bd7a',
              }}
            >
              {word}
              {i < WORDS.length - 1 ? '\u00a0' : ''}
            </span>
          ))}
        </p>
        <span className={`absolute top-[calc(50%+max(10vmin,78px)+1.25rem)] text-[0.72rem] tracking-[0.2em] text-[#c49a52] transition-opacity duration-700 ${folded ? 'opacity-100' : 'opacity-0'}`}>
          SSS FURNITURE · SALEM
        </span>
      </div>
    </section>
  );
}
