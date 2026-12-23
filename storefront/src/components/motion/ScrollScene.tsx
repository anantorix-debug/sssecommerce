'use client';

import { type ComponentPropsWithoutRef, type ElementType, useEffect, useRef } from 'react';

/** GSAP arrives once the page is idle, so it never competes with the first paint or first tap. */
const whenIdle = (run: () => void) => {
  if (!('requestIdleCallback' in window)) {
    const t = setTimeout(run, 600);
    return () => clearTimeout(t);
  }
  const id = requestIdleCallback(run, { timeout: 2500 });
  return () => cancelIdleCallback(id);
};
const loadGsap = async () => {
  const [{ gsap }, { ScrollTrigger }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger')]);
  gsap.registerPlugin(ScrollTrigger);
  return { gsap, ScrollTrigger };
};

/**
 * The storefront's one scroll-motion layer. Wrap a section in it and mark what moves:
 *
 *   data-parallax="12"   drifts by 12% of its own height while the section passes (scrubbed)
 *   data-fade-out        fades and lifts away as the section scrolls off the top (for heroes)
 *   data-clip            image tile opens from an inset frame when it first comes into view
 *
 * Everything is visible and static without JavaScript, under prefers-reduced-motion,
 * and on touch-only phones for the scrubbed effects (scroll-linked motion costs the most there).
 * Only transform, opacity and clip-path animate. GSAP reverts it all on unmount.
 */
export function ScrollScene<T extends ElementType = 'section'>({
  as,
  pin = 'bottom',
  ...rest
}: { as?: T; /** Where the scrubbed effects start: when the section's top meets the viewport's top or bottom. */ pin?: 'top' | 'bottom' } & Omit<ComponentPropsWithoutRef<T>, 'as'>) {
  const Tag = (as ?? 'section') as ElementType;
  const scope = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = scope.current;
    if (!root || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let undo: (() => void) | undefined;
    let gone = false;
    const start = async () => {
      const { gsap, ScrollTrigger } = await loadGsap();
      if (gone) return;
      const mm = gsap.matchMedia();

      // Scrubbed effects: pointer devices with motion allowed.
      mm.add('(prefers-reduced-motion: no-preference) and (hover: hover)', () => {
        const scroll = { trigger: root, start: `top ${pin}`, end: 'bottom top', scrub: 0.6 };
        root.querySelectorAll<HTMLElement>('[data-parallax]').forEach((el) => {
          gsap.fromTo(el, { yPercent: 0 }, { yPercent: Number(el.dataset.parallax) || 10, ease: 'none', scrollTrigger: scroll });
        });
        root.querySelectorAll<HTMLElement>('[data-fade-out]').forEach((el) => {
          gsap.to(el, { autoAlpha: 0, y: -60, ease: 'none', scrollTrigger: { trigger: root, start: 'top top', end: '70% top', scrub: 0.4 } });
        });
      });

      // One-time reveals: any device with motion allowed.
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const tiles = gsap.utils.toArray<HTMLElement>('[data-clip]', root).filter((el) => el.getBoundingClientRect().top > innerHeight); // never hide what is already on screen
        if (!tiles.length) return;
        gsap.set(tiles, { clipPath: 'inset(10% 8% 10% 8% round 1.25rem)', autoAlpha: 0 });
        ScrollTrigger.batch(tiles, {
          start: 'top 88%',
          once: true,
          onEnter: (batch) => {
            gsap.to(batch, { clipPath: 'inset(0% 0% 0% 0% round 1.25rem)', autoAlpha: 1, duration: 1.1, ease: 'expo.out', stagger: 0.08 });
            batch.forEach((el) => {
              const img = el.querySelector('img');
              if (img) gsap.fromTo(img, { scale: 1.18 }, { scale: 1, duration: 1.6, ease: 'expo.out', clearProps: 'transform' });
            });
          },
        });
      });

      undo = () => mm.revert();
    };
    const cancel = whenIdle(() => void start().catch(() => undefined)); // without it the page simply stays still
    return () => {
      gone = true;
      cancel();
      undo?.();
    };
  }, [pin]);

  return <Tag ref={scope} {...rest} />;
}
