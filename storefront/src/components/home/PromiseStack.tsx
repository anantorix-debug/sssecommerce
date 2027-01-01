'use client';

import { CalendarDays, RotateCcw, ShieldCheck, Wrench } from 'lucide-react';
import { useEffect, useRef } from 'react';

const ICONS = { calendar: CalendarDays, wrench: Wrench, rotate: RotateCcw, shield: ShieldCheck };
const TONES = [
  'bg-[#8e1012] text-white',
  'bg-[#f3e6d2] text-ink',
  'bg-[#1c1917] text-white',
  'bg-[#c49a52] text-ink',
];

/**
 * Stacking promise cards: each big card slides up and sticks a little below the last, and the ones underneath
 * shrink back and dim as the next covers them. Under reduced motion they are plain stacked cards.
 */
export function PromiseStack({ data }: { data: { items: { title: string; body: string; icon: keyof typeof ICONS }[] } }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cards = Array.from(el.querySelectorAll<HTMLElement>('[data-card]'));
    let raf = 0;
    const draw = () => {
      raf = 0;
      cards.forEach((c, i) => {
        const next = cards[i + 1];
        const inner = c.firstElementChild as HTMLElement;
        if (!next) {
          inner.style.transform = '';
          inner.style.filter = '';
          return;
        }
        const a = c.getBoundingClientRect();
        const b = next.getBoundingClientRect();
        // How far the next card has come over this one: 0 just touching, 1 fully on top.
        const t = Math.min(1, Math.max(0, (a.bottom - b.top) / a.height));
        const depth = cards.length - 1 - i;
        inner.style.transform = `scale(${(1 - t * 0.05 * Math.min(depth, 2)).toFixed(4)}) rotateX(${(t * 6).toFixed(2)}deg)`;
        inner.style.filter = `brightness(${(1 - t * 0.35).toFixed(3)})`;
      });
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    draw();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => {
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
      cancelAnimationFrame(raf);
    };
  }, []);

  if (!data.items?.length) return null;
  return (
    <section aria-label="Our promise" className="container-x py-14 lg:py-24">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 lg:mb-12">
        <div>
          <p className="eyebrow">Why SSS</p>
          <h2 className="display-lg mt-2 max-w-xl">Four promises on every piece</h2>
        </div>
        <p className="max-w-sm text-[0.95rem] text-ink/70">From our workshop in Salem to your room, this is what you can count on.</p>
      </div>
      <div ref={root} className="grid gap-5 [perspective:1400px]">
        {data.items.map((item, i) => {
          const Icon = ICONS[item.icon] ?? ShieldCheck;
          return (
            <div key={item.title} data-card className="sticky" style={{ top: `calc(5.5rem + ${i * 1.4}rem)` }}>
              <article
                className={`relative grid min-h-[15rem] origin-top overflow-hidden rounded-[2rem] p-7 shadow-[0_-10px_40px_rgb(0_0_0/0.12)] sm:grid-cols-[1fr_auto] sm:items-end sm:p-10 lg:min-h-[19rem] lg:p-14 ${TONES[i % TONES.length]}`}
              >
                <span aria-hidden className="pointer-events-none absolute -right-4 -top-10 font-display text-[clamp(8rem,22vw,17rem)] leading-none opacity-[0.12]">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div className="relative grid max-w-2xl gap-4">
                  <span className="grid h-14 w-14 place-items-center rounded-2xl bg-current/10 ring-1 ring-current/20">
                    <Icon className="h-6 w-6" strokeWidth={1.6} />
                  </span>
                  <h3 className="font-display text-[clamp(1.9rem,4.4vw,3.6rem)] leading-[1] tracking-tight">{item.title}</h3>
                  <p className="max-w-lg text-[1rem] leading-relaxed opacity-80 lg:text-[1.08rem]">{item.body}</p>
                </div>
                <span className="relative mt-6 text-[0.78rem] font-semibold uppercase tracking-[0.2em] opacity-70 sm:mt-0">
                  Promise {i + 1} of {data.items.length}
                </span>
              </article>
            </div>
          );
        })}
      </div>
    </section>
  );
}
