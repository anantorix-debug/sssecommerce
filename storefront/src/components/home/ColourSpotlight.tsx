'use client';

import clsx from 'clsx';
import { ArrowRight, Layers, ShieldCheck, Sofa, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { inr } from '@/lib/format';
import type { Img as ImgData } from '@/lib/types';
import { Img } from '../ui/Img';

export interface SpotlightColour {
  name: string;
  image: ImgData;
}

export interface SpotlightData {
  name: string;
  slug: string;
  price: number;
  mrp: number | null;
  warrantyMonths: number;
  fabrics: string[];
  cushions: string[];
  colours: SpotlightColour[];
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** A soft glow behind the sofa for each colour name, matched by the colour words in it; unknown names get gold. */
const TINT: [RegExp, string][] = [
  [/navy|marine|indigo|cobalt|blue/i, '#2f4d8f'],
  [/mustard|yellow|ochre/i, '#c99a1f'],
  [/olive/i, '#6b7a3a'],
  [/bottle|emerald|green/i, '#2f5d43'],
  [/rust|terracotta|orange/i, '#b4532a'],
  [/maroon|wine|red/i, '#8e1c22'],
  [/graphite|slate|charcoal|grey|gray/i, '#6a6e75'],
  [/beige|cream|sand|ivory/i, '#c8ab82'],
  [/brown|walnut|teak/i, '#7a5134'],
];
const tintOf = (name: string) => TINT.find(([re]) => re.test(name))?.[1] ?? '#c49a52';

/**
 * One sofa, pinned in a dark studio while the page scrolls. Scrolling turns a 3D carousel through
 * every colour, the big colour name behind it changes, the glow takes the colour, and the features
 * come in one by one. Dots jump to a colour. Under reduced motion it is a still colour picker.
 */
export function ColourSpotlight({ data }: { data: SpotlightData }) {
  const n = data.colours.length;
  const section = useRef<HTMLElement>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const [active, setActive] = useState(0);
  const [stage, setStage] = useState(0); // how many feature cards are showing (0-4)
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
    let lastA = -1;
    let lastS = -1;
    const draw = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      const p = span > 0 ? clamp(-r.top / span) : 0;
      const f = clamp(p * 1.08 - 0.02) * (n - 1);
      const mobile = window.innerWidth < 640;
      for (let k = 0; k < n; k++) {
        const d = k - f;
        const card = cards.current[k];
        if (!card) continue;
        const ad = Math.abs(d);
        card.style.transform = `translateX(${(d * (mobile ? 58 : 46)).toFixed(2)}%) translateZ(${(-ad * 220).toFixed(1)}px) rotateY(${(d * -38).toFixed(2)}deg) scale(${(1 - Math.min(ad, 1.5) * 0.12).toFixed(3)})`;
        card.style.opacity = clamp(1.35 - ad * 0.75).toFixed(3);
        card.style.zIndex = String(100 - Math.round(ad * 10));
        card.style.filter = `brightness(${(1 - Math.min(ad, 1) * 0.45).toFixed(3)})`;
      }
      const a = Math.round(clamp(f, 0, n - 1));
      if (a !== lastA) {
        lastA = a;
        setActive(a);
      }
      const s = Math.min(4, Math.floor(p * 5.2));
      if (s !== lastS) {
        lastS = s;
        setStage(s);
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
    if (reduced) return setActive(k);
    const el = section.current;
    if (!el) return;
    const span = el.offsetHeight - window.innerHeight;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const p = ((k / Math.max(1, n - 1)) + 0.02) / 1.08;
    window.scrollTo({ top: top + span * p, behavior: 'smooth' });
  };

  const colour = data.colours[active];
  const off = data.mrp && data.mrp > data.price ? Math.round(((data.mrp - data.price) / data.mrp) * 100) : 0;
  const years = data.warrantyMonths >= 12 && data.warrantyMonths % 12 === 0 ? `${data.warrantyMonths / 12}-year` : `${data.warrantyMonths}-month`;
  const features = [
    { icon: Layers, title: `${data.fabrics.length} fabric grades`, body: data.fabrics.join(' · ') },
    { icon: Sofa, title: 'Choose your cushion', body: data.cushions.length ? `${data.cushions.join(' or ')} seat` : 'Firm, supportive seat' },
    { icon: Sparkles, title: `${n} colours`, body: data.colours.map((c) => c.name).join(', ') },
    { icon: ShieldCheck, title: `${years} warranty`, body: 'Made in our Salem workshop' },
  ];
  const shown = reduced ? 4 : stage;

  return (
    <section
      ref={section}
      aria-labelledby="spotlight-title"
      className="relative bg-[#100e0c] text-white"
      style={{ height: reduced ? 'auto' : '340svh' }}
    >
      <div className={clsx('overflow-hidden', reduced ? 'py-16' : 'sticky top-0 flex h-[100svh] items-center')}>
        {/* Glow in the current colour, and the colour name written huge behind the sofa. */}
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-[48%] h-[70vmin] w-[90vmin] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[90px] transition-colors duration-700"
          style={{ background: tintOf(colour.name), opacity: 0.35 }}
        />
        <p
          aria-hidden
          key={colour.name}
          className="spot-word pointer-events-none absolute inset-x-0 top-[16%] select-none text-center font-display text-[clamp(4rem,17vw,15rem)] font-semibold uppercase leading-none tracking-tight text-transparent sm:top-[20%]"
          style={{ WebkitTextStroke: '1px rgba(255,255,255,0.16)' }}
        >
          {colour.name}
        </p>

        <div className="container-x relative w-full">
          <div className="flex flex-col items-center text-center">
            <p className="eyebrow text-[#e0bd7a]">One sofa, your colour</p>
            <h2 id="spotlight-title" className="mt-2 font-display text-[clamp(1.8rem,4vw,3rem)] leading-tight">
              {data.name}
            </h2>
          </div>

          {/* 3D colour carousel */}
          <div className="relative mx-auto mt-4 h-[38svh] w-full max-w-3xl sm:mt-6 sm:h-[44svh]" style={{ perspective: '1400px' }}>
            <div className="absolute inset-0" style={{ transformStyle: 'preserve-3d' }}>
              {data.colours.map((c, k) => (
                <div
                  key={c.name}
                  ref={(e) => {
                    cards.current[k] = e;
                  }}
                  className={clsx(
                    'absolute inset-y-0 left-[12%] right-[12%] overflow-hidden rounded-3xl bg-white shadow-2xl will-change-transform sm:left-[18%] sm:right-[18%]',
                    reduced && k !== active && 'hidden',
                  )}
                  style={reduced ? undefined : { transform: `translateX(${k * 46}%)`, opacity: k === 0 ? 1 : 0 }}
                  aria-hidden={k !== active}
                >
                  <Img image={c.image} alt={`${data.name} in ${c.name}`} sizes="(min-width: 768px) 560px, 80vw" className="object-cover" />
                </div>
              ))}
            </div>
          </div>

          {/* Colour dots */}
          <div className="mt-5 flex items-center justify-center gap-3" role="group" aria-label="Colours">
            {data.colours.map((c, k) => (
              <button
                key={c.name}
                type="button"
                onClick={() => jump(k)}
                aria-pressed={k === active}
                aria-label={c.name}
                title={c.name}
                className={clsx(
                  'h-7 w-7 rounded-full border-2 transition',
                  k === active ? 'scale-110 border-white' : 'border-white/25 hover:border-white/60',
                )}
                style={{ background: tintOf(c.name) }}
              />
            ))}
            <span className="ml-2 min-w-[7rem] text-left text-sm text-white/80">{colour.name}</span>
          </div>

          {/* Features arrive one by one as you scroll */}
          <ul className="mx-auto mt-6 grid max-w-4xl grid-cols-2 gap-2 sm:mt-8 sm:grid-cols-4 sm:gap-3">
            {features.map((ft, i) => (
              <li
                key={ft.title}
                className={clsx(
                  'rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-left backdrop-blur transition-all duration-500 sm:p-4',
                  i < shown ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0',
                )}
              >
                <ft.icon className="h-4 w-4 text-[#e0bd7a]" aria-hidden />
                <p className="mt-2 text-sm font-semibold">{ft.title}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-white/65">{ft.body}</p>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 sm:mt-8">
            <p className="text-sm">
              <span className="text-lg font-semibold">{inr(data.price)}</span>
              {off > 0 && (
                <>
                  <span className="ml-2 text-white/50 line-through">{inr(data.mrp!)}</span>
                  <span className="ml-2 font-semibold text-[#e0bd7a]">{off}% off</span>
                </>
              )}
            </p>
            <Link
              href={`/products/${data.slug}`}
              className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-ink transition hover:bg-[#e0bd7a]"
            >
              Open this sofa <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
