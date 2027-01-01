'use client';

import { useEffect } from 'react';

/**
 * Mouse-driven depth for the hero: the photo layer ([data-hero-bg]) turns slightly in 3D towards the pointer
 * while the words ([data-hero-fg]) drift the other way, so the headline seems to float in front of the room.
 * A soft light ([data-hero-glow]) follows the pointer. Pointer devices only; off under reduced motion.
 */
export function HeroDepth() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !window.matchMedia('(pointer: fine)').matches) return;
    const bg = document.querySelector<HTMLElement>('[data-hero-bg]');
    const fg = document.querySelector<HTMLElement>('[data-hero-fg]');
    const glow = document.querySelector<HTMLElement>('[data-hero-glow]');
    if (!bg) return;
    let tx = 0;
    let ty = 0;
    let x = 0;
    let y = 0;
    let raf = 0;
    const loop = () => {
      x += (tx - x) * 0.07;
      y += (ty - y) * 0.07;
      bg.style.transform = `perspective(1600px) rotateY(${(x * 3.2).toFixed(3)}deg) rotateX(${(-y * 2.4).toFixed(3)}deg) scale(1.06)`;
      if (fg) fg.style.transform = `translate3d(${(-x * 14).toFixed(2)}px, ${(-y * 10).toFixed(2)}px, 0)`;
      if (glow) glow.style.transform = `translate3d(${(x * 30).toFixed(1)}vw, ${(y * 25).toFixed(1)}vh, 0)`;
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.001 ? requestAnimationFrame(loop) : 0;
    };
    const onMove = (e: PointerEvent) => {
      if (window.scrollY > window.innerHeight) return;
      tx = e.clientX / window.innerWidth - 0.5;
      ty = e.clientY / window.innerHeight - 0.5;
      if (!raf) raf = requestAnimationFrame(loop);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(raf);
    };
  }, []);
  return null;
}
