'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { FACTS, FOUNDER, FounderSection } from './Founder';
import { GrowField3D } from './GrowField3D';

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const ease = (t: number) => 1 - Math.pow(1 - t, 3);
/** 0→1 while p moves from a to b. */
const span = (p: number, a: number, b: number) => ease(clamp((p - a) / (b - a)));

/**
 * About page "people behind it", as a pinned 3D scene: the portrait flies in from depth and
 * turns to face you, its gold frame and badge float on their own layers, then the headline and
 * the three facts fly in one by one. Phones and reduced motion get the plain section.
 */
export function Founder3D() {
  const [on, setOn] = useState(false);
  const sec = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const prog = useRef(0);

  useEffect(() => {
    const wide = window.matchMedia('(min-width: 1024px)');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pick = () => setOn(wide.matches && !still.matches);
    pick();
    wide.addEventListener('change', pick);
    still.addEventListener('change', pick);
    return () => {
      wide.removeEventListener('change', pick);
      still.removeEventListener('change', pick);
    };
  }, []);

  useEffect(() => {
    if (!on) return;
    let raf = 0;
    let visible = false;
    let shown = 0;
    let mx = 0;
    let my = 0;
    let tx = 0;
    let ty = 0;
    const q = (sel: string) => stage.current?.querySelector<HTMLElement>(sel) ?? null;
    const qa = (sel: string) => Array.from(stage.current?.querySelectorAll<HTMLElement>(sel) ?? []);
    const onMove = (e: PointerEvent) => {
      tx = e.clientX / window.innerWidth - 0.5;
      ty = e.clientY / window.innerHeight - 0.5;
    };
    const tick = () => {
      const el = sec.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const p = clamp(-r.top / Math.max(1, el.offsetHeight - window.innerHeight));
      shown += (p - shown) * 0.14;
      prog.current = p;
      mx += (tx - mx) * 0.08;
      my += (ty - my) * 0.08;
      const s = shown;

      const a = span(s, 0, 0.38); // portrait arrives
      const ph = q('[data-phoenix]');
      if (ph) {
        const f = span(s, 0.08, 0.45);
        const settle = span(s, 0.32, 0.62); // words arriving: glide right, soften
        // glide: a slow swooping figure-eight, with a lift on each wing-beat
        const tt = performance.now() / 1000;
        const gx = Math.sin(tt * 0.45) * 26 + mx * -16 + settle * window.innerWidth * 0.17;
        const gy = Math.sin(tt * 0.9) * 12 - Math.abs(Math.sin(tt * 1.25)) * 8;
        const bank = Math.sin(tt * 0.45 + 0.6) * 3;
        ph.style.transform = `translate3d(${gx.toFixed(1)}px, calc(${((1 - f) * 22).toFixed(2)}svh + ${gy.toFixed(1)}px), 0) rotate(${bank.toFixed(2)}deg) scale(${(0.62 + f * 0.38).toFixed(3)})`;
        ph.style.opacity = String(Math.min(1, f * 1.4) * (1 - settle * 0.48));
      }
      const world = q('[data-world]');
      if (world) world.style.transform = `rotateY(${(mx * 6 + (s - 0.5) * 6).toFixed(2)}deg) rotateX(${(-my * 4).toFixed(2)}deg)`;
      const photo = q('[data-photo]');
      if (photo) {
        photo.style.transform = `translate3d(${((1 - a) * -120).toFixed(1)}px, ${((1 - a) * 60).toFixed(1)}px, ${((1 - a) * -700).toFixed(1)}px) rotateY(${((1 - a) * 48).toFixed(2)}deg) rotateX(${((1 - a) * 10).toFixed(2)}deg)`;
        photo.style.opacity = String(0.15 + a * 0.85);
      }
      const frame = q('[data-frame]');
      if (frame) frame.style.transform = `translate3d(${(26 + (1 - a) * 80).toFixed(1)}px, ${(26 + (1 - a) * 40).toFixed(1)}px, ${(-90 - (1 - a) * 500).toFixed(1)}px)`;
      const badge = q('[data-badge]');
      if (badge) {
        const b = span(s, 0.22, 0.45);
        badge.style.transform = `translate3d(${((1 - b) * 80).toFixed(1)}px, 0, ${(140 * b).toFixed(1)}px) rotateY(${((1 - b) * -30).toFixed(1)}deg)`;
        badge.style.opacity = String(b);
      }
      const head = q('[data-head]');
      if (head) {
        const h = span(s, 0.3, 0.55);
        head.style.transform = `translate3d(${((1 - h) * 80).toFixed(1)}px, 0, ${((1 - h) * -300).toFixed(1)}px) rotateY(${((1 - h) * -25).toFixed(1)}deg)`;
        head.style.opacity = String(h);
        head.style.filter = `blur(${((1 - h) * 8).toFixed(1)}px)`;
      }
      qa('[data-fact]').forEach((f, i) => {
        const k = span(s, 0.5 + i * 0.1, 0.72 + i * 0.1);
        f.style.transform = `translate3d(${((1 - k) * 160).toFixed(1)}px, ${((1 - k) * 40).toFixed(1)}px, ${((1 - k) * -420).toFixed(1)}px) rotateY(${((1 - k) * -60).toFixed(1)}deg)`;
        f.style.opacity = String(k);
      });
      if (visible) raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(tick);
    }, { rootMargin: '20%' });
    if (sec.current) io.observe(sec.current);
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
    };
  }, [on]);

  if (!on) return <FounderSection />;

  const { photo, width, height, name, role } = FOUNDER;
  return (
    <section ref={sec} aria-labelledby="founder-title" className="relative h-[260svh] bg-[#14110e] text-white">
      <div ref={stage} className="sticky top-0 isolate flex h-[100svh] items-center overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute -left-40 top-1/4 -z-10 h-[38rem] w-[38rem] rounded-full bg-[radial-gradient(circle,rgb(196_154_82/0.22),transparent_65%)]" />
        <div aria-hidden className="pointer-events-none absolute -right-32 -top-24 -z-10 h-[30rem] w-[30rem] rounded-full bg-[radial-gradient(circle,rgb(142_16_18/0.28),transparent_65%)]" />
        {/* wooden pillars growing up behind the scene */}
        <GrowField3D progress={prog} />
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(20_17_14/0.05),rgb(20_17_14/0.2)_38%,rgb(20_17_14/0.84)_56%,rgb(20_17_14/0.8)),linear-gradient(180deg,rgb(20_17_14/0.35),transparent_30%)]" />
        {/* the phoenix rising: black background dropped with screen blending, so only the fire shows */}
        <div
          data-phoenix
          aria-hidden
          style={{
            // sized so the whole bird fits below the header; rises in the middle, then glides right and softens behind the words
            width: 'min(74vw, 120svh)',
            left: 'calc(50% - min(74vw, 120svh) / 2)',
            top: 'max(84px, calc(50% - min(74vw, 120svh) * 0.28 + 3svh))',
          }}
          className="pointer-events-none absolute -z-10 opacity-0 mix-blend-screen will-change-transform"
        >
          <video src="/videos/phoenix.mp4" poster="/videos/phoenix.jpg" muted loop playsInline autoPlay preload="auto" className="h-auto w-full" />
        </div>
        <div className="container-x w-full [perspective:1600px]">
          <div data-world className="grid grid-cols-12 items-center gap-16 [transform-style:preserve-3d] will-change-transform">
            <div className="relative col-span-5 [transform-style:preserve-3d]">
              <div data-frame aria-hidden className="absolute inset-0 rounded-[2rem] border border-[#c49a52]/50 will-change-transform" />
              <div data-photo className="relative overflow-hidden rounded-[1.75rem] bg-white/5 shadow-[0_50px_100px_-30px_rgb(0_0_0/0.85)] will-change-transform">
                <Image src={photo} alt={`${name}, ${role}`} width={width} height={height} sizes="40vw" className="h-auto max-h-[72svh] w-full object-cover" />
                <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-[linear-gradient(180deg,transparent,rgb(20_17_14/0.75))]" />
                <div className="absolute inset-x-0 bottom-0 p-6">
                  <p className="font-display text-[1.5rem] leading-tight">{name}</p>
                  <p className="text-[0.86rem] text-white/75">{role}</p>
                </div>
              </div>
              <div data-badge className="absolute -right-6 top-6 rounded-full border border-[#c49a52]/50 bg-[#14110e]/85 px-4 py-2 text-[0.8rem] font-medium shadow-lg backdrop-blur-md will-change-transform">
                Salem, Tamil Nadu
              </div>
            </div>

            <div className="col-span-7 grid gap-8 [transform-style:preserve-3d]">
              <div data-head className="grid gap-4 will-change-transform">
                <p className="eyebrow text-[#c49a52]">The people behind it</p>
                <h2 id="founder-title" className="display-lg">
                  Furniture made by people
                  <br /> you can meet.
                </h2>
                <p className="max-w-[36rem] text-[1.02rem] leading-relaxed text-white/75">
                  SSS Furniture is a Salem shop, not a faraway warehouse. Visit our showroom, see the wood and fabric for yourself, and talk to the people who make and deliver your furniture.
                </p>
              </div>
              <ul className="grid grid-cols-3 gap-3 [transform-style:preserve-3d]">
                {FACTS.map((f) => (
                  <li key={f.title} data-fact className="will-change-transform">
                    <div className="h-full rounded-2xl border border-white/10 bg-[#14110e]/75 p-5 backdrop-blur-md">
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#c49a52]/15 text-[#e0bd7a]">
                        <f.icon className="h-5 w-5" strokeWidth={1.7} />
                      </span>
                      <p className="mt-4 font-medium">{f.title}</p>
                      <p className="mt-1 text-[0.88rem] leading-relaxed text-white/65">{f.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
