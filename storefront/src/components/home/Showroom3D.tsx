'use client';

import clsx from 'clsx';
import { ArrowLeft, ArrowRight, Hand } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { inr } from '@/lib/format';
import type { ProductCard } from '@/lib/types';
import { Img } from '../ui/Img';

/**
 * A ring of real products floating in 3D (CSS 3D transforms, no WebGL). It turns slowly on its own,
 * follows a drag or a flick with inertia, turns as the page scrolls past, and tilts towards the mouse.
 * The piece facing you is lit; the rest fade into the dark. Buttons and keyboard focus turn it too.
 * The loop only runs while the section is on screen. Under reduced motion it stays still and snaps.
 */
export function Showroom3D({ items }: { items: ProductCard[] }) {
  const n = items.length;
  const step = 360 / n;
  const stage = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLAnchorElement | null)[]>([]);
  const st = useRef({ angle: 0, target: 0, vel: 0, tiltX: -6, tiltY: 0, dragging: false, moved: 0, lastX: 0, idle: 0, radius: 600, visible: false, reduced: false, scrollY: 0 });
  const [active, setActive] = useState(0);
  const [radius, setRadius] = useState(600);
  const [cardW, setCardW] = useState(240);

  const indexOf = (angle: number) => (((Math.round(-angle / step) % n) + n) % n);

  // Size: card width from the stage width; the ring radius leaves a small gap between neighbours.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const fit = () => {
      const w = el.clientWidth;
      const cw = Math.round(Math.min(260, Math.max(150, w * (w < 640 ? 0.42 : 0.19))));
      const r = Math.round((cw / 2 / Math.tan(Math.PI / n)) * 1.12);
      st.current.radius = r;
      setCardW(cw);
      setRadius(r);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [n]);

  const turnTo = useCallback(
    (i: number) => {
      const s = st.current;
      // Nearest way round to card i.
      const cur = -s.target / step;
      const base = Math.round(cur / n) * n;
      let goal = base + i;
      if (goal - cur > n / 2) goal -= n;
      if (cur - goal > n / 2) goal += n;
      s.target = -goal * step;
      s.vel = 0;
      s.idle = 0;
      if (s.reduced) s.angle = s.target;
    },
    [n, step],
  );

  useEffect(() => {
    const el = stage.current;
    const r = ring.current;
    if (!el || !r) return;
    const s = st.current;
    s.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    s.scrollY = scrollY;
    let raf = 0;
    let last = performance.now();
    let shown = -1;

    const paint = () => {
      r.style.transform = `translateZ(${-s.radius}px) rotateX(${s.tiltX}deg) rotateY(${s.angle + s.tiltY}deg)`;
      cards.current.forEach((c, i) => {
        if (!c) return;
        // How squarely this card faces the viewer: 1 in front, 0 at the side, negative behind.
        const facing = Math.cos(((i * step + s.angle) * Math.PI) / 180);
        const lit = Math.max(0, facing);
        c.style.opacity = String(0.18 + 0.82 * lit ** 1.6);
        c.style.filter = `brightness(${0.45 + 0.55 * lit}) saturate(${0.6 + 0.4 * lit})`;
        c.style.pointerEvents = facing > 0.55 ? 'auto' : 'none';
        c.tabIndex = facing > 0.55 ? 0 : -1;
      });
      const idx = indexOf(s.angle);
      if (idx !== shown) {
        shown = idx;
        setActive(idx);
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(48, now - last) / 16.67;
      last = now;
      if (s.reduced) {
        s.angle = s.target;
      } else if (!s.dragging) {
        if (Math.abs(s.vel) > 0.02) {
          s.angle += s.vel * dt;
          s.target = s.angle;
          s.vel *= 0.94 ** dt;
        } else {
          s.vel = 0;
          s.idle += dt;
          // After a short rest, drift slowly; otherwise settle on the nearest piece.
          if (s.idle > 150) s.target -= 0.06 * dt;
          else if (s.idle > 20) s.target = -Math.round(-s.target / step) * step;
          s.angle += (s.target - s.angle) * Math.min(1, 0.08 * dt);
        }
      }
      paint();
      if (s.visible) raf = requestAnimationFrame(tick);
    };

    const start = () => {
      cancelAnimationFrame(raf);
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      s.visible = e.isIntersecting;
      if (s.visible) start();
      else cancelAnimationFrame(raf);
    });
    io.observe(el);

    // Scrolling past turns the ring a little.
    const onScroll = () => {
      const dy = scrollY - s.scrollY;
      s.scrollY = scrollY;
      if (!s.visible || s.reduced || s.dragging) return;
      s.target -= dy * 0.06;
      s.idle = 0;
    };
    addEventListener('scroll', onScroll, { passive: true });

    // Drag or flick to spin.
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      s.dragging = true;
      s.moved = 0;
      s.lastX = e.clientX;
      s.vel = 0;
      s.idle = 0;
    };
    const move = (e: PointerEvent) => {
      if (s.dragging) {
        const dx = e.clientX - s.lastX;
        s.lastX = e.clientX;
        s.moved += Math.abs(dx);
        if (s.moved > 6 && !el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId);
        s.angle += dx * 0.22;
        s.target = s.angle;
        s.vel = dx * 0.22;
        if (s.reduced) paint();
      } else if (e.pointerType === 'mouse' && !s.reduced) {
        const b = el.getBoundingClientRect();
        const x = (e.clientX - b.left) / b.width - 0.5;
        const y = (e.clientY - b.top) / b.height - 0.5;
        s.tiltX = -6 + y * -8;
        s.tiltY = x * 6;
      }
    };
    const up = (e: PointerEvent) => {
      if (!s.dragging) return;
      s.dragging = false;
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
      if (s.reduced) {
        s.angle = s.target = -Math.round(-s.angle / step) * step;
        s.vel = 0;
        paint();
      }
    };
    const leave = () => {
      s.tiltX = -6;
      s.tiltY = 0;
    };
    // A drag must not open the piece under the pointer.
    const click = (e: MouseEvent) => {
      if (s.moved > 6) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    el.addEventListener('pointerdown', down);
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('click', click, true);
    paint();

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      removeEventListener('scroll', onScroll);
      el.removeEventListener('pointerdown', down);
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('click', click, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, step]);

  const cur = items[active];
  const off = cur?.mrp && cur.mrp > cur.price ? Math.round(((cur.mrp - cur.price) / cur.mrp) * 100) : 0;

  return (
    <section aria-label="3D showroom" className="showroom3d relative mt-14 overflow-hidden bg-[#14110e] py-16 text-[#f4efe6] lg:mt-24 lg:py-24">
      {/* warm spotlight and floor glow */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_45%_at_50%_38%,rgba(214,170,110,0.22),transparent_70%)]" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-[18%] mx-auto h-24 w-[70%] rounded-[50%] bg-[radial-gradient(closest-side,rgba(214,170,110,0.25),transparent)] blur-2xl" />

      <div className="container-x relative grid gap-3 text-center">
        <p className="eyebrow text-[#d6aa6e]">Step inside</p>
        <h2 className="display-lg">The SSS showroom, in 3D</h2>
        <p className="mx-auto max-w-xl text-[0.98rem] text-[#f4efe6]/70">
          Turn the ring to walk through our furniture. Drag, flick or scroll, then tap the piece in front to open it.
        </p>
      </div>

      <div
        ref={stage}
        className="relative mx-auto mt-6 h-[clamp(24rem,38vw,30rem)] max-w-[110rem] cursor-grab touch-pan-y select-none active:cursor-grabbing"
        style={{ perspective: `${Math.round(radius * 2.4)}px`, perspectiveOrigin: '50% 40%' }}
      >
        <div ref={ring} className="absolute left-1/2 top-[42%] will-change-transform" style={{ transformStyle: 'preserve-3d' }}>
          {items.map((p, i) => (
            <Link
              key={p.id}
              ref={(el) => {
                cards.current[i] = el;
              }}
              href={`/products/${p.slug}`}
              draggable={false}
              onFocus={() => turnTo(i)}
              aria-label={`${p.name}, ${inr(p.price)}`}
              className="showroom3d-card absolute block rounded-2xl bg-[#f4efe6] shadow-[0_30px_60px_-20px_rgba(0,0,0,0.7)] outline-offset-4 [backface-visibility:hidden]"
              style={{
                width: cardW,
                height: Math.round(cardW * 1.25),
                left: -cardW / 2,
                top: -Math.round(cardW * 0.625),
                transform: `rotateY(${i * step}deg) translateZ(${radius}px)`,
              }}
            >
              <span className="absolute inset-0 overflow-hidden rounded-2xl">
                <Img image={p.image} alt="" sizes="260px" className="pointer-events-none object-cover" draggable={false} />
                <span aria-hidden className="absolute inset-0 bg-[linear-gradient(115deg,transparent_35%,rgba(255,255,255,0.28)_50%,transparent_65%)] opacity-60 mix-blend-overlay" />
              </span>
            </Link>
          ))}
        </div>
      </div>

      <div className="container-x relative mt-2 flex flex-col items-center gap-4 text-center" aria-live="polite">
        {cur && (
          <div key={cur.id} className="grid animate-[fade-in_.4s_ease-out] gap-1">
            <p className="text-[0.78rem] uppercase tracking-[0.18em] text-[#d6aa6e]">{cur.category.name}</p>
            <p className="font-display text-[1.45rem] leading-tight lg:text-[1.7rem]">{cur.name}</p>
            <p className="tabular text-[1rem]">
              <span className="font-semibold">{inr(cur.price)}</span>
              {off > 0 && (
                <>
                  <span className="ml-2 text-[#f4efe6]/45 line-through">{inr(cur.mrp!)}</span>
                  <span className="ml-2 text-[#9fd6a4]">{off}% off</span>
                </>
              )}
            </p>
          </div>
        )}
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => turnTo((active - 1 + n) % n)} aria-label="Previous piece" className="grid h-11 w-11 place-items-center rounded-full border border-[#f4efe6]/25 transition-colors hover:border-[#f4efe6] hover:bg-[#f4efe6]/10">
            <ArrowLeft className="h-4 w-4" />
          </button>
          {cur && (
            <Link href={`/products/${cur.slug}`} className="rounded-full bg-[#f4efe6] px-6 py-3 text-[0.9rem] font-medium text-[#14110e] transition-transform hover:scale-[1.03]">
              Open this piece
            </Link>
          )}
          <button type="button" onClick={() => turnTo((active + 1) % n)} aria-label="Next piece" className="grid h-11 w-11 place-items-center rounded-full border border-[#f4efe6]/25 transition-colors hover:border-[#f4efe6] hover:bg-[#f4efe6]/10">
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
        <p className={clsx('flex items-center gap-1.5 text-[0.75rem] text-[#f4efe6]/45')}>
          <Hand className="h-3.5 w-3.5" /> Drag to turn · {active + 1} of {n}
        </p>
      </div>
    </section>
  );
}
