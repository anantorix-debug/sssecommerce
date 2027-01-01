'use client';

import clsx from 'clsx';
import { useEffect, useRef, useState } from 'react';
import type { Img as ImgData } from '@/lib/types';
import { Img } from '../ui/Img';

interface Data {
  eyebrow?: string;
  title: string;
  items: { title: string; body: string; image: ImgData | null }[];
}

/**
 * "What it's made of": a pinned section where a three-sided prism turns as you scroll,
 * one material per face, with its words beside it. Phones and reduced motion get plain cards.
 */
export function MaterialsPrism({ data }: { data: Data }) {
  const items = data.items.slice(0, 6);
  const n = items.length;
  const sec = useRef<HTMLElement>(null);
  const prism = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [mode, setMode] = useState<'3d' | 'flat'>('flat');

  useEffect(() => {
    const wide = window.matchMedia('(min-width: 900px)');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pick = () => setMode(wide.matches && !still.matches && n >= 3 ? '3d' : 'flat');
    pick();
    wide.addEventListener('change', pick);
    still.addEventListener('change', pick);
    return () => {
      wide.removeEventListener('change', pick);
      still.removeEventListener('change', pick);
    };
  }, [n]);

  useEffect(() => {
    if (mode !== '3d') return;
    let raf = 0;
    let shown = 0;
    let visible = false;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) raf = requestAnimationFrame(tick);
    }, { rootMargin: '20%' });
    const tick = () => {
      const el = sec.current;
      const pr = prism.current;
      if (!el || !pr) return;
      const r = el.getBoundingClientRect();
      const total = el.offsetHeight - window.innerHeight;
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, total)));
      // Hold on each face a little, then turn to the next.
      const seg = p * (n - 1);
      const k = Math.floor(seg);
      const f = seg - k;
      const eased = k + (f < 0.25 ? 0 : f > 0.85 ? 1 : (f - 0.25) / 0.6);
      const target = Math.min(n - 1, eased);
      shown += (target - shown) * 0.12;
      pr.style.transform = `translateZ(calc(var(--r) * -1)) rotateX(${(-4 + p * 8).toFixed(2)}deg) rotateY(${(-shown * (360 / n)).toFixed(3)}deg)`;
      const a = Math.round(shown);
      setActive((cur) => (cur === a ? cur : a));
      if (visible) raf = requestAnimationFrame(tick);
    };
    if (sec.current) io.observe(sec.current);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [mode, n]);

  if (!n) return null;

  if (mode === 'flat') {
    return (
      <section className="bg-ink py-14 text-paper lg:py-24" aria-labelledby="materials-title">
        <div className="container-x">
          {data.eyebrow && <p className="eyebrow text-brass-soft">{data.eyebrow}</p>}
          <h2 id="materials-title" className="display-lg mt-3">{data.title}</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 md:grid-cols-3">
            {items.map((item) => (
              <article key={item.title} className="relative overflow-hidden rounded-[1.25rem]">
                <div className="relative aspect-[4/5]">
                  <Img image={item.image} alt="" sizes="(min-width: 640px) 45vw, 100vw" className="object-cover" />
                  <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_40%,rgb(10_9_8/0.88))]" />
                </div>
                <div className="absolute inset-x-0 bottom-0 grid gap-1.5 p-6">
                  <h3 className="display-sm text-white">{item.title}</h3>
                  <p className="text-[0.92rem] leading-relaxed text-white/80">{item.body}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    );
  }

  const angle = 360 / n;
  return (
    <section ref={sec} className="relative bg-ink text-paper" style={{ height: `${n * 90 + 60}svh` }} aria-labelledby="materials-title">
      <div className="sticky top-0 flex h-[100svh] items-center overflow-hidden">
        {/* warm light behind the prism */}
        <div aria-hidden className="pointer-events-none absolute right-[8%] top-1/2 h-[70vh] w-[55vw] -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(196_154_82/0.22),transparent)] blur-2xl" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-[linear-gradient(180deg,transparent,rgb(0_0_0/0.35))]" />

        <div className="container-x relative grid w-full grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-center gap-10">
          <div>
            {data.eyebrow && <p className="eyebrow text-brass-soft">{data.eyebrow}</p>}
            <h2 id="materials-title" className="display-lg mt-3 max-w-[14ch]">{data.title}</h2>

            <div className="relative mt-10 min-h-[11rem]">
              {items.map((item, i) => (
                <div
                  key={item.title}
                  aria-hidden={i !== active}
                  className={clsx(
                    'absolute inset-0 transition-[opacity,transform,filter] duration-700 ease-[var(--ease-out-soft)]',
                    i === active ? 'translate-y-0 opacity-100 blur-0' : i < active ? '-translate-y-6 opacity-0 blur-sm' : 'translate-y-6 opacity-0 blur-sm',
                  )}
                >
                  <p className="font-display text-[0.9rem] tabular text-brass-soft">
                    {String(i + 1).padStart(2, '0')} <span className="text-white/35">/ {String(n).padStart(2, '0')}</span>
                  </p>
                  <h3 className="mt-2 font-display text-[clamp(1.8rem,3vw,2.6rem)] leading-tight text-white">{item.title}</h3>
                  <p className="mt-3 max-w-[38ch] text-[1rem] leading-relaxed text-white/75">{item.body}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 flex gap-2" aria-hidden>
              {items.map((item, i) => (
                <span key={item.title} className={clsx('h-[3px] rounded-full transition-all duration-500', i === active ? 'w-12 bg-brass-soft' : 'w-6 bg-white/20')} />
              ))}
            </div>
          </div>

          {/* the prism */}
          <div className="relative h-[min(68vh,560px)] [perspective:1800px]">
            <div
              ref={prism}
              className="absolute left-1/2 top-0 h-full w-[min(30vw,420px)] -translate-x-1/2 [transform-style:preserve-3d] will-change-transform"
              // Distance from the prism's centre to each face, so the faces meet at the edges.
              style={{ ['--r' as string]: `calc(min(30vw, 420px) / (2 * ${Math.tan(Math.PI / n).toFixed(5)}))`, marginLeft: 0 }}
            >
              {items.map((item, i) => (
                <figure
                  key={item.title}
                  className="absolute inset-0 overflow-hidden rounded-[1.4rem] bg-[#221d18] shadow-[0_40px_80px_-30px_rgb(0_0_0/0.8)] [backface-visibility:hidden]"
                  style={{ transform: `rotateY(${i * angle}deg) translateZ(var(--r))` }}
                >
                  <Img image={item.image} alt="" sizes="(min-width: 900px) 30vw, 1px" className="object-cover" />
                  <div className={clsx('absolute inset-0 transition-opacity duration-700', i === active ? 'bg-black/0' : 'bg-black/45')} />
                  <div className="absolute inset-x-0 bottom-0 bg-[linear-gradient(180deg,transparent,rgb(10_9_8/0.8))] p-6">
                    <p className="font-display text-[1.15rem] text-white">{item.title}</p>
                  </div>
                  <span aria-hidden className="absolute inset-0 rounded-[1.4rem] ring-1 ring-inset ring-white/10" />
                </figure>
              ))}
            </div>
            {/* floor reflection / shadow */}
            <div aria-hidden className="absolute -bottom-8 left-1/2 h-10 w-[min(34vw,480px)] -translate-x-1/2 rounded-[50%] bg-black/60 blur-xl" />
          </div>
        </div>
      </div>
    </section>
  );
}
