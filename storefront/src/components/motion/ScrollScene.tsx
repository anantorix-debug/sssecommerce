'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { type ComponentPropsWithoutRef, type ElementType, useRef } from 'react';

gsap.registerPlugin(useGSAP, ScrollTrigger);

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

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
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
        const tiles = gsap.utils.toArray<HTMLElement>('[data-clip]', root);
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

      return () => mm.revert();
    },
    { scope },
  );

  return <Tag ref={scope} {...rest} />;
}
