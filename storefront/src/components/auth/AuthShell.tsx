'use client';

import { CalendarDays, Heart, PackageCheck } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { GrowField3D } from '../about/GrowField3D';

const CHIPS = [
  { icon: PackageCheck, title: 'Track every order', body: 'From our Salem workshop to your door', z: 60 },
  { icon: CalendarDays, title: 'Pick your delivery day', body: 'Choose a slot that suits you', z: 120 },
  { icon: Heart, title: 'Save pieces you love', body: 'Come back to them any time', z: 90 },
];

/**
 * Sign-in and sign-up: a dark full-width scene with 3D wooden pillars growing behind it,
 * floating feature cards on the left, and the form on a cream card that flips in.
 * Phones and reduced motion get the same layout without the 3D background.
 */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode; image?: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const grow = useRef(0);
  const [rich, setRich] = useState(false);

  useEffect(() => {
    setRich(window.matchMedia('(min-width: 1024px)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  useEffect(() => {
    if (!rich) return;
    const el = stage.current;
    let raf = 0;
    let tx = 0;
    let ty = 0;
    let x = 0;
    let y = 0;
    const t0 = performance.now();
    const onMove = (e: PointerEvent) => {
      tx = e.clientX / window.innerWidth - 0.5;
      ty = e.clientY / window.innerHeight - 0.5;
    };
    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      // Pillars grow up over the first few seconds, then breathe a little with the pointer.
      grow.current = Math.min(0.78, t / 3.2) + Math.max(0, -ty) * 0.12;
      x += (tx - x) * 0.07;
      y += (ty - y) * 0.07;
      if (el) el.style.transform = `rotateY(${(x * 14 + Math.sin(t * 0.5) * 2 - 10).toFixed(2)}deg) rotateX(${(-y * 10 + 6).toFixed(2)}deg)`;
      raf = requestAnimationFrame(tick);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(raf);
    };
  }, [rich]);

  return (
    <div className="relative isolate overflow-hidden bg-[#14110e] text-white">
      {rich && <GrowField3D progress={grow} />}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(70%_80%_at_20%_40%,rgb(196_154_82/0.18),transparent_60%),linear-gradient(90deg,rgb(20_17_14/0.55),rgb(20_17_14/0.25)_45%,rgb(20_17_14/0.7))]" />

      <div className="container-x grid min-h-[calc(100svh-9rem)] items-center gap-12 py-12 lg:grid-cols-12 lg:py-16">
        {/* left: headline and floating cards */}
        <div className="hidden lg:col-span-6 lg:block">
          <p className="eyebrow text-[#e0bd7a]">Your SSS Furniture account</p>
          <h2 className="display-xl mt-4 max-w-[12ch] text-white">Your home, one sign-in away.</h2>
          <div className="mt-12 [perspective:1400px]">
            <div ref={stage} className="grid max-w-md gap-4 [transform-style:preserve-3d] will-change-transform [transform:rotateY(-10deg)_rotateX(6deg)]">
              {CHIPS.map((c, i) => (
                <div
                  key={c.title}
                  className="auth-chip flex items-center gap-4 rounded-2xl border border-white/15 bg-white/[0.08] px-5 py-4 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.8)] backdrop-blur-md"
                  style={{ transform: `translateZ(${c.z}px) translateX(${i * 28}px)`, animationDelay: `${250 + i * 150}ms` }}
                >
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#c49a52] text-[#14110e]">
                    <c.icon className="h-5 w-5" strokeWidth={1.8} />
                  </span>
                  <span className="grid">
                    <span className="font-semibold leading-tight">{c.title}</span>
                    <span className="text-[0.86rem] text-white/70">{c.body}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* right: the form card */}
        <div className="[perspective:1600px] lg:col-span-5 lg:col-start-8">
          <div className="auth-card relative mx-auto grid w-full max-w-md gap-8 rounded-[1.75rem] border border-white/20 bg-paper p-6 text-ink shadow-[0_50px_120px_-40px_rgb(0_0_0/0.9)] sm:p-8">
            <span aria-hidden className="pointer-events-none absolute inset-x-8 -top-px h-[2px] rounded-full bg-[linear-gradient(90deg,transparent,#c49a52,transparent)]" />
            <header className="grid gap-3">
              <h1 className="display-lg">{title}</h1>
              {subtitle && <p className="text-ink-soft">{subtitle}</p>}
            </header>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
