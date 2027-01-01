'use client';

import clsx from 'clsx';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

const ROOM_STEPS = [
  { at: 0, eyebrow: 'Start here', title: 'An empty room.', body: 'Bare walls, a plain floor and morning light. Every home starts like this.' },
  { at: 0.22, eyebrow: 'Step 1', title: 'Add a bed made in Salem.', body: 'Solid wood, made to order in our own workshop.' },
  { at: 0.5, eyebrow: 'Step 2', title: 'Storage that fits.', body: 'Wardrobes and dressers sized for real Indian bedrooms.' },
  { at: 0.74, eyebrow: 'Step 3', title: 'Finish it with warmth.', body: 'Rugs, curtains and lamps bring it together.' },
];

export interface BuildConfig {
  id: string;
  eyebrow: string;
  video: { lg: string; sm: string; start: string; end: string; sharp?: string };
  steps: { at: number; eyebrow: string; title: string; body: string }[];
  ctas: { label: string; href: string }[];
  objectPos?: string;
  tone?: 'dark' | 'light';
}

export const ROOM_BUILD: BuildConfig = {
  id: 'build',
  eyebrow: 'Build your bedroom',
  video: { lg: '/videos/room-build.mp4', sm: '/videos/room-build-sm.mp4', start: '/videos/room-build-start.jpg', end: '/videos/room-build-end.jpg', sharp: '/videos/room-build-sharp.webp' },
  steps: ROOM_STEPS,
  ctas: [
    { label: 'Shop beds', href: '/shop/bedroom/beds' },
    { label: 'Shop wardrobes', href: '/shop/bedroom/wardrobes' },
  ],
  objectPos: 'object-[65%_50%]',
};

export const SOFA_BUILD: BuildConfig = {
  id: 'sofa-build',
  eyebrow: 'Watch it come together',
  video: { lg: '/videos/sofa-build.mp4', sm: '/videos/sofa-build-sm.mp4', start: '/videos/sofa-build-start.jpg', end: '/videos/sofa-build-end.jpg' },
  steps: [
    { at: 0, eyebrow: 'Piece 1', title: 'Tapered walnut legs.', body: 'Solid wood, turned and finished by hand.' },
    { at: 0.2, eyebrow: 'Piece 2', title: 'A hardwood base frame.', body: 'Jointed and braced in our Salem workshop.' },
    { at: 0.4, eyebrow: 'Piece 3', title: 'Deep seat cushions.', body: 'High-density foam, in a hard or soft feel.' },
    { at: 0.62, eyebrow: 'Piece 4', title: 'Plump back cushions.', body: 'Wrapped in the fabric grade you choose.' },
    { at: 0.82, eyebrow: 'Finished', title: 'Arms lock in. Sit back.', body: 'Made to order in five colours and three fabrics.' },
  ],
  ctas: [
    { label: 'Shop sofas', href: '/shop/living-room/sofas' },
    { label: 'See the Hartwell', href: '/products/hartwell-3-seater-fabric-sofa' },
  ],
  objectPos: 'object-center lg:object-contain lg:object-right',
  tone: 'light',
};

export const TEAK_BUILD: BuildConfig = {
  id: 'teak-build',
  eyebrow: 'Solid teak, made in Salem',
  video: { lg: '/videos/teak-build.mp4', sm: '/videos/teak-build-sm.mp4', start: '/videos/teak-build-start.jpg', end: '/videos/teak-build-end.jpg', sharp: '/videos/teak-build-sharp.webp' },
  steps: [
    { at: 0, eyebrow: 'Step 1', title: 'Teak side frames.', body: 'Slatted arms cut and joined from seasoned teak.' },
    { at: 0.18, eyebrow: 'Step 2', title: 'An L-shaped base.', body: 'Two slatted frames meet and lock at the corner.' },
    { at: 0.38, eyebrow: 'Step 3', title: 'Leather seat cushions.', body: 'Firm foam wrapped in soft tan leatherette.' },
    { at: 0.58, eyebrow: 'Step 4', title: 'Backrests and cushions.', body: 'Slatted teak backs with plump scatter cushions.' },
    { at: 0.8, eyebrow: 'Finished', title: 'Your living room, ready.', body: 'Made to order in your size, with a matching coffee table.' },
  ],
  ctas: [
    { label: 'Shop sofas', href: '/shop/living-room/sofas' },
    { label: 'Ask for a custom size', href: '/contact' },
  ],
  objectPos: 'object-center',
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/**
 * "The room builds itself": a pinned full-screen video that plays forward and back with the scroll,
 * from an empty room to a finished SSS bedroom, with the story told step by step beside it.
 * The video is encoded with every frame a keyframe so seeking is smooth. It loads only near the screen.
 * Under reduced motion the finished room is shown as a still picture with the last step.
 */
export function RoomBuild({ config = ROOM_BUILD }: { config?: BuildConfig }) {
  const STEPS = config.steps;
  const section = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
  }, []);

  // Pick the video size for the screen, and only once the section is close.
  useEffect(() => {
    if (reduced) return;
    const el = section.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSrc(window.innerWidth < 900 ? config.video.sm : config.video.lg);
          io.disconnect();
        }
      },
      { rootMargin: '150% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reduced]);

  useEffect(() => {
    if (reduced || !src) return;
    const el = section.current;
    const v = video.current;
    if (!el || !v) return;
    let raf = 0;
    let target = 0;
    let shown = 0;
    let lastStep = -1;
    let lastDone = false;
    const tick = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      const p = span > 0 ? clamp(-r.top / span) : 0;
      // The video finishes a little before the section ends, so the last frame holds with the button.
      target = clamp(p / 0.86);
      shown += (target - shown) * 0.22;
      if (Math.abs(target - shown) < 0.0005) shown = target;
      if (v.duration && Number.isFinite(v.duration)) {
        const t = shown * (v.duration - 0.05);
        if (Math.abs(v.currentTime - t) > 0.02) v.currentTime = t;
      }
      if (bar.current) bar.current.style.transform = `scaleX(${p.toFixed(4)})`;
      let s = 0;
      for (let i = 0; i < STEPS.length; i++) if (target >= STEPS[i].at) s = i;
      if (s !== lastStep) {
        lastStep = s;
        setStep(s);
      }
      const d = p > 0.9;
      if (d !== lastDone) {
        lastDone = d;
        setDone(d);
      }
      if (shown !== target) raf = requestAnimationFrame(tick);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    v.addEventListener('loadedmetadata', onScroll);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      v.removeEventListener('loadedmetadata', onScroll);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
    };
    }, [reduced, src, STEPS]);

  const s = reduced ? STEPS[STEPS.length - 1] : STEPS[step];
  const showCta = reduced || done;

  return (
    <section
      ref={section}
      aria-labelledby={`${config.id}-title`}
      className={clsx('relative', config.tone === 'light' ? 'bg-[linear-gradient(180deg,#a29f9a,#b4b1ac_55%,#d0cbc6)] text-white' : 'bg-[#1a1612] text-white')}
      style={{ height: reduced ? 'auto' : '320svh' }}
    >
      <div className={clsx('overflow-hidden', config.tone === 'light' && 'bg-[linear-gradient(180deg,#a29f9a,#b4b1ac_55%,#d0cbc6)]', reduced ? 'relative h-[80svh]' : 'sticky top-0 h-[100svh]')}>
        {reduced || !src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={reduced ? config.video.end : config.video.start}
            alt=""
            className={clsx('absolute inset-0 h-full w-full object-cover', config.objectPos)}
          />
        ) : (
          <video
            ref={video}
            src={src}
            poster={config.video.start}
            muted
            playsInline
            preload="auto"
            aria-hidden
            className={clsx('absolute inset-0 h-full w-full object-cover', config.objectPos)}
          />
        )}
        {config.video.sharp && !reduced && (
          // The video is soft at full screen; once the room is built, the sharp photo it ends on fades in on top.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={config.video.sharp}
            alt=""
            loading="lazy"
            className={clsx('absolute inset-0 h-full w-full object-cover transition-opacity duration-700', config.objectPos, step === STEPS.length - 1 && done ? 'opacity-100' : 'opacity-0')}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/25 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/60 to-transparent" />

        <div className="container-x relative flex h-full flex-col justify-center">
          <p className="eyebrow text-[#e0bd7a]">
            <span id={`${config.id}-title`}>{config.eyebrow}</span>
          </p>
          <div key={s.title} className="chapter-in mt-4 max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-white/60">{s.eyebrow}</p>
            <h2 className="mt-2 font-display text-[clamp(2.2rem,6vw,4.75rem)] leading-[0.98] tracking-tight">{s.title}</h2>
            <p className="mt-4 max-w-md text-base text-white/85 sm:text-lg">{s.body}</p>
          </div>

          <div
            className={clsx(
              'mt-8 flex flex-wrap gap-3 transition-all duration-500',
              showCta ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0',
            )}
          >
            {config.ctas.map((c, k) => (
              <Link
                key={c.href}
                href={c.href}
                tabIndex={showCta ? undefined : -1}
                className={
                  k === 0
                    ? 'inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-ink transition hover:bg-[#e0bd7a]'
                    : 'inline-flex items-center gap-2 rounded-full border border-white/40 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10'
                }
              >
                {c.label} {k === 0 && <ArrowRight className="h-4 w-4" />}
              </Link>
            ))}
          </div>

          {/* Step dots */}
          {!reduced && (
            <ol className="absolute bottom-10 left-0 right-0 container-x flex gap-2" aria-hidden>
              {STEPS.map((x, i) => (
                <li key={x.title} className={clsx('h-1 flex-1 rounded-full transition-colors duration-500 sm:max-w-24', i <= step ? 'bg-[#e0bd7a]' : 'bg-white/20')} />
              ))}
            </ol>
          )}
        </div>
        {!reduced && (
          <div className="absolute inset-x-0 bottom-0 h-0.5 bg-white/10">
            <div ref={bar} className="h-full origin-left bg-white/60" style={{ transform: 'scaleX(0)' }} />
          </div>
        )}
      </div>
    </section>
  );
}
