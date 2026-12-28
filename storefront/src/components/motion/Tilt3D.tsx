'use client';

import { useEffect } from 'react';

/**
 * One listener for the whole site: any element marked data-tilt leans towards the mouse in 3D
 * (up to 7°) with a soft moving glare. Mouse only; touch screens and reduced motion get nothing
 * (globals.css also turns the transform off there). Values go into CSS variables, so React never re-renders.
 */
export function Tilt3D() {
  useEffect(() => {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let current: HTMLElement | null = null;
    let raf = 0;
    let last: PointerEvent | null = null;

    const reset = (el: HTMLElement) => {
      el.removeAttribute('data-tilting');
      el.style.setProperty('--tilt-x', '0deg');
      el.style.setProperty('--tilt-y', '0deg');
    };
    const apply = () => {
      raf = 0;
      if (!current || !last) return;
      const b = current.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (last.clientX - b.left) / b.width));
      const y = Math.min(1, Math.max(0, (last.clientY - b.top) / b.height));
      current.style.setProperty('--tilt-x', `${((0.5 - y) * 14).toFixed(2)}deg`);
      current.style.setProperty('--tilt-y', `${((x - 0.5) * 14).toFixed(2)}deg`);
      current.style.setProperty('--glare-x', `${(x * 100).toFixed(1)}%`);
      current.style.setProperty('--glare-y', `${(y * 100).toFixed(1)}%`);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const el = (e.target as Element | null)?.closest?.<HTMLElement>('[data-tilt]') ?? null;
      if (el !== current) {
        if (current) reset(current);
        current = el;
        current?.setAttribute('data-tilting', '');
      }
      last = e;
      if (current && !raf) raf = requestAnimationFrame(apply);
    };
    const out = (e: PointerEvent) => {
      if (!e.relatedTarget && current) {
        reset(current);
        current = null;
      }
    };
    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerout', out);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerout', out);
      if (current) reset(current);
    };
  }, []);
  return null;
}
