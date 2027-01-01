'use client';

import clsx from 'clsx';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { inr } from '@/lib/format';
import type { Img as ImgData } from '@/lib/types';
import { Img } from '../ui/Img';

export interface Chapter {
  key: string;
  title: string;
  line: string;
  href: string;
  count: number;
  fromPrice: number | null;
  image: ImgData;
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t: number) => t * t * (3 - 2 * t);

/**
 * Full-screen room chapters, pinned while the page scrolls. Each next room wipes up over the last one,
 * the old photo sinks back and darkens, and the headline, count and button change with it.
 * Under reduced motion the chapters are plain stacked blocks.
 */
export function RoomChapters({ chapters }: { chapters: Chapter[] }) {
  const n = chapters.length;
  const section = useRef<HTMLElement>(null);
  const layers = useRef<(HTMLDivElement | null)[]>([]);
  const imgs = useRef<(HTMLDivElement | null)[]>([]);
  const shade = useRef<(HTMLDivElement | null)[]>([]);
  const bar = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  useEffect(() => {
    if (reduced) return;
    const el = section.current;
    if (!el) return;
    let raf = 0;
    let last = -1;
    const draw = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      const p = span > 0 ? clamp(-r.top / span) : 0;
      const f = p * (n - 1);
      for (let k = 0; k < n; k++) {
        // How far room k has wiped in (k=0 is always in), and how far the room above it has covered it.
        const rin = k === 0 ? 1 : ease(clamp((f - (k - 1) - 0.35) / 0.65));
        const cov = k === n - 1 ? 0 : ease(clamp((f - k - 0.35) / 0.65));
        const layer = layers.current[k];
        const img = imgs.current[k];
        const sh = shade.current[k];
        if (layer) layer.style.clipPath = `inset(${((1 - rin) * 100).toFixed(2)}% 0 0 0)`;
        if (img) img.style.transform = `scale(${(1.08 - 0.08 * rin - 0.03 * cov).toFixed(4)}) translateY(${(cov * -4).toFixed(2)}%)`;
        if (sh) sh.style.opacity = (cov * 0.55).toFixed(3);
      }
      if (bar.current) bar.current.style.transform = `scaleX(${p.toFixed(4)})`;
      const idx = Math.round(clamp(f, 0, n - 1));
      if (idx !== last) {
        last = idx;
        setActive(idx);
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    draw();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [n, reduced]);

  const jump = (k: number) => {
    const el = section.current;
    if (!el) return;
    const span = el.offsetHeight - window.innerHeight;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + (span * k) / Math.max(1, n - 1), behavior: reduced ? 'auto' : 'smooth' });
  };

  if (reduced) {
    return (
      <section aria-labelledby="rooms-title" className="bg-ink py-16 text-white">
        <div className="container-x">
          <p className="eyebrow text-[#e0bd7a]">Shop by room</p>
          <h2 id="rooms-title" className="display-lg mt-2">Every room, made in Salem.</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {chapters.map((c) => (
              <Link key={c.key} href={c.href} className="group relative block aspect-[16/10] overflow-hidden rounded-2xl">
                <Img image={c.image} sizes="(min-width: 640px) 50vw, 100vw" className="object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
                <div className="absolute bottom-0 p-5">
                  <p className="font-display text-2xl">{c.title}</p>
                  <p className="mt-1 text-sm text-white/80">{c.line}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    );
  }

  const c = chapters[active];
  return (
    <section ref={section} aria-labelledby="rooms-title" className="relative bg-ink text-white" style={{ height: `${n * 100}svh` }}>
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {chapters.map((ch, k) => (
          <div
            key={ch.key}
            ref={(e) => {
              layers.current[k] = e;
            }}
            className="absolute inset-0 will-change-[clip-path]"
            style={{ clipPath: k === 0 ? 'inset(0 0 0 0)' : 'inset(100% 0 0 0)', zIndex: k }}
            aria-hidden={k !== active}
          >
            <div
              ref={(e) => {
                imgs.current[k] = e;
              }}
              className="absolute inset-0 will-change-transform"
            >
              <Img image={ch.image} sizes="100vw" quality={85} priority={k === 0} loading={k === 0 ? undefined : 'eager'} className="object-cover object-[70%_55%]" />
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/10" />
            <div
              ref={(e) => {
                shade.current[k] = e;
              }}
              className="absolute inset-0 bg-black opacity-0"
            />
          </div>
        ))}

        {/* Words and controls sit above every photo layer. */}
        <div className="relative z-50 flex h-full flex-col justify-end">
          <div className="container-x pb-14 sm:pb-20">
            <p className="eyebrow text-[#e0bd7a]">
              <span id="rooms-title">Shop by room</span>
              <span className="ml-3 text-white/70">
                {String(active + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}
              </span>
            </p>
            <div key={c.key} className="chapter-in mt-3 max-w-2xl">
              <h2 className="font-display text-[clamp(2.4rem,7vw,5.5rem)] leading-[0.95] tracking-tight">{c.title}</h2>
              <p className="mt-4 max-w-lg text-base text-white/85 sm:text-lg">{c.line}</p>
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Link
                  href={c.href}
                  className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-ink transition hover:bg-[#e0bd7a]"
                >
                  Shop {c.title.toLowerCase()} <ArrowRight className="h-4 w-4" />
                </Link>
                <p className="text-sm text-white/80">
                  {c.count} {c.count === 1 ? 'design' : 'designs'}
                  {c.fromPrice != null && <> · from {inr(c.fromPrice)}</>}
                </p>
              </div>
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/15">
            <div ref={bar} className="h-full origin-left bg-[#e0bd7a]" style={{ transform: 'scaleX(0)' }} />
          </div>
        </div>

        {/* Chapter list on wide screens; each name jumps to its room. */}
        <nav aria-label="Rooms" className="absolute right-6 top-1/2 z-50 hidden -translate-y-1/2 flex-col gap-3 lg:flex xl:right-10">
          {chapters.map((ch, k) => (
            <button
              key={ch.key}
              type="button"
              onClick={() => jump(k)}
              aria-current={k === active ? 'true' : undefined}
              className={clsx(
                'group flex items-center justify-end gap-3 text-right text-sm transition',
                k === active ? 'text-white' : 'text-white/55 hover:text-white/90',
              )}
            >
              <span className={clsx('transition', k === active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100')}>{ch.title}</span>
              <span className={clsx('h-px transition-all', k === active ? 'w-10 bg-[#e0bd7a]' : 'w-5 bg-white/50')} />
            </button>
          ))}
        </nav>
      </div>
    </section>
  );
}
