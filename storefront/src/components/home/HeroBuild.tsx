'use client';

import clsx from 'clsx';
import { ArrowDown, ArrowRight, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { type CSSProperties, Fragment, useEffect, useRef, useState } from 'react';
import { HeroDepth } from './HeroDepth';

interface HeroData {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  ctaPrimary?: { label: string; href: string };
  ctaSecondary?: { label: string; href: string };
}

export interface HeroFilm {
  start: string;
  lg: string;
  sm: string;
  sharp: string;
  alt: string;
  pos: string;
  steps: { at: number; label: string }[];
  tags: { t: string; s: string; pos: string }[];
}

export const MATTRESS_FILM: HeroFilm = {
  start: '/videos/mattress-build-start.jpg',
  lg: '/videos/mattress-build.mp4',
  sm: '/videos/mattress-build-sm.mp4',
  sharp: '/images/home/ch-mattresses.webp',
  alt: 'Grey quilted pillow-top mattress on a light oak bed with an upholstered headboard',
  pos: 'object-[66%_50%]',
  steps: [
    { at: 0, label: 'Pocket springs' },
    { at: 1.5, label: 'Support foam' },
    { at: 2.3, label: 'Comfort layer' },
    { at: 3.5, label: 'Pillow-top' },
  ],
  tags: [
    { t: 'Pillow-top mattresses', s: 'Nilkamal, Repose and Peps', pos: 'left-[70%] top-[40%]' },
    { t: 'Single and double sizes', s: 'Delivered to your door', pos: 'left-[56%] top-[70%]' },
  ],
};

export const TEAK_FILM: HeroFilm = {
  start: '/videos/teak-build-start.jpg',
  lg: '/videos/teak-build.mp4',
  sm: '/videos/teak-build-sm.mp4',
  sharp: '/images/home/hero-teak.webp',
  alt: 'Solid teak L-shaped sofa with tan leather cushions and a matching teak coffee table',
  pos: 'object-[62%_50%]',
  steps: [
    { at: 0, label: 'Teak frames' },
    { at: 1.3, label: 'Slatted base' },
    { at: 2.2, label: 'Leather cushions' },
    { at: 3.4, label: 'Finishing touches' },
  ],
  tags: [
    { t: 'Solid teak L-sofa', s: 'Made to order, your size', pos: 'left-[64%] top-[34%]' },
    { t: 'Matching coffee table', s: 'Slatted teak shelf', pos: 'left-[52%] top-[64%]' },
  ],
};

const delay = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;

/**
 * Cinematic opening: the page opens on an empty room and a teak L-sofa builds itself in five seconds,
 * then the sharp finished photo settles in and glass tags point at what we make. The headline rises in over it.
 * The empty-room still is the first paint; the film starts after load. Reduced motion or data saver:
 * the finished photo only.
 */
export function HeroBuild({ data, film = MATTRESS_FILM }: { data: HeroData; film?: HeroFilm }) {
  const STEPS = film.steps;
  const video = useRef<HTMLVideoElement>(null);
  const [phase, setPhase] = useState<'still' | 'playing' | 'done'>('still');
  const [step, setStep] = useState(0);
  const [skip, setSkip] = useState(false);
  const words = data.title.split(/\s+/).filter(Boolean);
  const after = 250 + words.length * 70 + 150;

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (reduce || saveData) {
      setSkip(true);
      setPhase('done');
      return;
    }
    const start = () => {
      const v = video.current;
      if (!v) return;
      v.src = window.innerWidth < 900 ? film.sm : film.lg;
      v.play()
        .then(() => setPhase('playing'))
        .catch(() => setPhase('done'));
    };
    if (document.readyState === 'complete') setTimeout(start, 350);
    else window.addEventListener('load', () => setTimeout(start, 350), { once: true });
  }, []);

  const onTime = () => {
    const t = video.current?.currentTime ?? 0;
    let s = 0;
    STEPS.forEach((x, i) => {
      if (t >= x.at) s = i;
    });
    setStep(s);
  };

  const replay = () => {
    const v = video.current;
    if (!v) return;
    v.currentTime = 0;
    void v.play().then(() => setPhase('playing'));
  };

  const done = phase === 'done';

  return (
    <section aria-label="Introduction" className="relative isolate flex min-h-[86svh] items-end overflow-hidden bg-[#15110d] text-white lg:min-h-[calc(100svh-2.25rem)] lg:items-center">
      <HeroDepth />
      <div className="absolute inset-0 -z-10">
        <div data-hero-bg className="absolute inset-0 will-change-transform">
          {/* First paint: the empty room (or the finished room when the film is skipped). */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={skip ? film.sharp : film.start}
            alt=""
            fetchPriority="high"
            className={clsx('absolute inset-0 h-full w-full object-cover', film.pos)}
          />
          <video
            ref={video}
            muted
            playsInline
            preload="none"
            aria-hidden
            onTimeUpdate={onTime}
            onEnded={() => setPhase('done')}
            className={clsx('absolute inset-0 h-full w-full object-cover transition-opacity duration-700', film.pos, phase === 'still' ? 'opacity-0' : 'opacity-100')}
          />
          {/* The film is soft at full screen, so the sharp photo it ends on takes over. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={film.sharp}
            alt={film.alt}
            className={clsx('absolute inset-0 h-full w-full object-cover transition-opacity duration-1000', film.pos, done ? 'opacity-100' : 'opacity-0')}
          />
        </div>
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(12_9_6/0.55)_0%,rgb(12_9_6/0)_28%,rgb(12_9_6/0.1)_55%,rgb(12_9_6/0.85)_100%)]" />
        <div className="absolute inset-0 hidden bg-[linear-gradient(90deg,rgb(12_9_6/0.82)_0%,rgb(12_9_6/0.55)_30%,rgb(12_9_6/0)_58%)] lg:block" />
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden mix-blend-soft-light">
          <div data-hero-glow className="absolute left-1/2 top-1/2 h-[70vmax] w-[70vmax] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgb(255_220_170/0.6),transparent_60%)]" />
        </div>
      </div>

      {/* Glass tags on the finished room */}
      <div aria-hidden className="pointer-events-none absolute inset-0 hidden md:block">
        {film.tags.map((x, k) => ({ ...x, d: k * 180 })).map((x) => (
          <div
            key={x.t}
            className={clsx('absolute transition-all duration-700', x.pos, done ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0')}
            style={{ transitionDelay: done ? `${x.d + 400}ms` : '0ms' }}
          >
            <span className="absolute -left-2 -top-2 h-4 w-4 rounded-full bg-white shadow-[0_0_0_6px_rgb(255_255_255/0.25)]">
              <span className="absolute inset-0 animate-ping rounded-full bg-white/60" />
            </span>
            <div className="ml-5 rounded-2xl border border-white/25 bg-white/15 px-4 py-2.5 backdrop-blur-xl">
              <p className="text-[0.9rem] font-semibold">{x.t}</p>
              <p className="text-[0.76rem] text-white/75">{x.s}</p>
            </div>
          </div>
        ))}
      </div>

      <div data-hero-fg className="container-x relative w-full pb-14 pt-28 will-change-transform lg:py-28">
        <div className="grid max-w-[40rem] gap-6">
          {data.eyebrow && (
            <p className="hero-rise text-[0.74rem] font-semibold uppercase tracking-[0.24em] text-[#e6c58a]" style={delay(150)}>
              {data.eyebrow}
            </p>
          )}
          <h1 className="font-display text-[clamp(2.6rem,6.2vw,5.6rem)] font-medium leading-[0.98] tracking-tight">
            {words.map((w, i) => (
              <Fragment key={i}>
                {i > 0 && ' '}
                <span className="word-mask">
                  <span style={delay(250 + i * 70)}>{w}</span>
                </span>
              </Fragment>
            ))}
          </h1>
          {data.subtitle && (
            <p className="hero-rise max-w-lg text-[1.05rem] leading-relaxed text-white/85 lg:text-[1.12rem]" style={delay(after)}>
              {data.subtitle}
            </p>
          )}
          <div className="hero-rise mt-1 flex flex-wrap gap-3" style={delay(after + 120)}>
            {data.ctaPrimary && (
              <Link
                href={data.ctaPrimary.href}
                className="group inline-flex items-center gap-2 rounded-full bg-white px-7 py-4 text-[0.95rem] font-semibold text-ink transition hover:bg-[#e6c58a]"
              >
                {data.ctaPrimary.label}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
            )}
            {data.ctaSecondary && (
              <Link
                href={data.ctaSecondary.href}
                className="inline-flex items-center gap-2 rounded-full border border-white/45 bg-white/5 px-7 py-4 text-[0.95rem] font-semibold text-white backdrop-blur transition hover:bg-white hover:text-ink"
              >
                {data.ctaSecondary.label}
              </Link>
            )}
          </div>

          {/* Build status while the film plays, then a replay button */}
          <div className="hero-rise mt-4 h-10" style={delay(after + 260)}>
            {!skip && (
              <div className="inline-flex items-center gap-3 rounded-full border border-white/20 bg-black/25 py-1.5 pl-2 pr-4 text-[0.8rem] backdrop-blur">
                {done ? (
                  <button onClick={replay} className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 font-semibold hover:bg-white/25">
                    <RotateCcw className="h-3.5 w-3.5" /> Watch it build again
                  </button>
                ) : (
                  <>
                    <span className="flex gap-1">
                      {STEPS.map((x, i) => (
                        <span key={x.label} className={clsx('h-1.5 w-6 rounded-full transition-colors duration-500', phase === 'playing' && i <= step ? 'bg-[#e6c58a]' : 'bg-white/25')} />
                      ))}
                    </span>
                    <span className="text-white/85">{phase === 'playing' ? `Building · ${STEPS[step].label}` : 'Built in our Salem workshop'}</span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <a href="#after-hero" className="absolute bottom-5 left-1/2 hidden -translate-x-1/2 text-white/70 hover:text-white md:block" aria-label="Scroll to content">
        <ArrowDown className="h-4 w-4 animate-bounce" strokeWidth={1.5} />
      </a>
    </section>
  );
}
