'use client';

import clsx from 'clsx';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import type { ProductCard as Card } from '@/lib/types';
import { ProductCard } from './ProductCard';

export function ProductRail({ products, className }: { products: Card[]; className?: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const update = () => setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
    update();
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      el.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  // Parallax: as the page scrolls past, the cards float at staggered heights and the rail drifts sideways,
  // while each photo shifts inside its frame. Pointer and wide screens only; off under reduced motion.
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = wrap.current;
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const draw = () => {
      raf = 0;
      const r = root.getBoundingClientRect();
      const vh = window.innerHeight;
      if (r.bottom < 0 || r.top > vh) return;
      const p = (vh - r.top) / (vh + r.height); // 0 entering at bottom → 1 leaving at top
      const c = p - 0.5;
      const wide = window.innerWidth >= 768;
      const cards = root.querySelectorAll<HTMLElement>('[data-par]');
      cards.forEach((el, i) => {
        const lift = wide ? (i % 2 ? 1 : -1) * c * 70 : 0;
        el.style.transform = `translate3d(${(-c * (wide ? 60 : 24)).toFixed(1)}px, ${lift.toFixed(1)}px, 0)`;
        const img = el.querySelector<HTMLElement>('[data-tilt] img');
        if (img) img.style.transform = `scale(1.12) translate3d(${(c * -22).toFixed(1)}px, ${(c * 30).toFixed(1)}px, 0)`;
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

  const scroll = (dir: 1 | -1) => track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.8, behavior: 'smooth' });

  return (
    <div ref={wrap} className={clsx('relative', className)}>
      <div ref={track} className="no-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto py-12 -my-12 md:py-16 md:-my-16 scroll-px-[clamp(1rem,4vw,3rem)] px-[clamp(1rem,4vw,3rem)] pb-2 lg:gap-6">
        {products.map((p, i) => (
          <div key={p.id} data-par className="w-[68vw] shrink-0 snap-start will-change-transform sm:w-[40vw] lg:w-[calc((min(100vw,90rem)-6rem-4.5rem)/4)]">
          <ProductCard product={p} className="reveal" style={{ '--reveal-delay': `${Math.min(i, 4) * 80}ms` } as CSSProperties} sizes="(min-width: 1024px) 24vw, (min-width: 640px) 40vw, 68vw" priority={i < 2 && false} />
          </div>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-[38%] hidden justify-between px-6 lg:flex">
        <RailButton onClick={() => scroll(-1)} hidden={edges.start} label="Previous products">
          <ArrowLeft className="h-5 w-5" strokeWidth={1.5} />
        </RailButton>
        <RailButton onClick={() => scroll(1)} hidden={edges.end} label="Next products">
          <ArrowRight className="h-5 w-5" strokeWidth={1.5} />
        </RailButton>
      </div>
    </div>
  );
}

function RailButton({ onClick, hidden, label, children }: { onClick: () => void; hidden: boolean; label: string; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      tabIndex={hidden ? -1 : 0}
      className={clsx('pointer-events-auto grid h-12 w-12 place-items-center rounded-full bg-paper/95 shadow-[0_8px_24px_rgb(0_0_0/0.12)] backdrop-blur transition-opacity duration-300 hover:bg-white', hidden && 'pointer-events-none opacity-0')}
    >
      {children}
    </button>
  );
}
