'use client';

import { useEffect } from 'react';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * Scroll-linked depth for whole page sections, one listener for the page:
 * - [data-depth="in"]: the block rises out of the page in 3D as it comes up the screen
 *   (tilted back, lower and smaller, then flat and full size).
 * - [data-depth="out"]: the block leans back and shrinks into a rounded card as it scrolls away (the hero).
 * Nothing moves under reduced motion. Never put it on a block that contains a sticky section.
 */
export function Depth3D() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-depth]'));
    if (!els.length) return;
    for (const el of els) {
      el.style.willChange = 'transform';
      el.style.transformOrigin = el.dataset.depth === 'out' ? '50% 0%' : '50% 100%';
    }
    let raf = 0;
    const draw = () => {
      raf = 0;
      const vh = window.innerHeight;
      for (const el of els) {
        const r = el.getBoundingClientRect();
        if (r.bottom < -vh || r.top > vh * 2) continue;
        if (el.dataset.depth === 'out') {
          const t = ease(clamp(-r.top / (r.height * 0.9)));
          el.style.transform = `perspective(1400px) rotateX(${(t * 7).toFixed(2)}deg) scale(${(1 - t * 0.1).toFixed(4)})`;
          el.style.borderRadius = `${(t * 32).toFixed(1)}px`;
          el.style.overflow = 'hidden';
          el.style.opacity = (1 - t * 0.5).toFixed(3);
        } else {
          // 0 when the top edge sits at the bottom of the screen, 1 once it reaches 62% of the way up.
          const t = ease(clamp((vh - r.top) / (vh * 0.38)));
          el.style.transform = `perspective(1400px) translateY(${((1 - t) * 70).toFixed(1)}px) rotateX(${((1 - t) * 14).toFixed(2)}deg) scale(${(0.94 + t * 0.06).toFixed(4)})`;
          el.style.opacity = (0.35 + t * 0.65).toFixed(3);
        }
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
      for (const el of els) {
        el.style.transform = '';
        el.style.opacity = '';
        el.style.willChange = '';
      }
    };
  }, []);
  return null;
}
