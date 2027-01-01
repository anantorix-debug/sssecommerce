'use client';

import clsx from 'clsx';
import { Box, Eye, GitCompareArrows, Heart } from 'lucide-react';
import dynamic from 'next/dynamic';
import { type CSSProperties, useCallback, useState } from 'react';
import type { ProductCard as Card } from '@/lib/types';
import { TransitionLink } from '../motion';
import { useSaved } from '../providers';
import { Img } from '../ui/Img';
import { Price, Stars } from '../ui/misc';

const loadQuickView = () => import('./QuickView').then((m) => m.QuickView);
const QuickView = dynamic(loadQuickView, { ssr: false });

interface Props {
  product: Card;
  priority?: boolean;
  sizes?: string;
  className?: string;
  style?: CSSProperties;
  showCompare?: boolean;
}

/** Product card: second image on hover, finish swatches swap the image, quick view, wishlist and compare. */
export function ProductCard({ product: p, priority, sizes = '(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw', className, style, showCompare = true, colours }: Props & { colours?: string[] }) {
  const { wishlist, toggleWishlist, compare, toggleCompare } = useSaved();
  const [swatch, setSwatch] = useState<number | null>(null);
  const [quick, setQuick] = useState(false);
  const closeQuick = useCallback(() => setQuick(false), []);
  const saved = wishlist.has(p.id);
  const comparing = compare.includes(p.id);
  // A colour filter on the page shows each piece in its first matching colour.
  const filtered = colours?.length ? p.swatches.findIndex((x) => x.family && colours.includes(x.family)) : -1;
  const shownSwatch = swatch ?? (filtered >= 0 ? filtered : null);
  const active = shownSwatch !== null ? p.swatches[shownSwatch] : null;
  const image = active?.image ?? p.image;
  const href = `/products/${p.slug}${active ? `?finish=${encodeURIComponent(active.value)}` : ''}`;

  return (
    <article className={clsx('group relative grid min-w-0 content-start gap-3', className)} style={style}>
      <div className="relative">
        <TransitionLink href={href} data-tilt className="shine-hover relative block aspect-[4/5] overflow-hidden rounded-[1.1rem] bg-paper-2" aria-label={p.name}>
          <span aria-hidden className="tilt-glare" />
          <span data-vt-image className="absolute inset-0 block">
            <Img
              image={image}
              alt={image?.alt ?? p.name}
              sizes={sizes}
              priority={priority}
              className={clsx('object-cover transition-[opacity,transform] duration-700 ease-[var(--ease-out-soft)]', p.hoverImage && !active ? 'group-hover:opacity-0' : 'group-hover:scale-[1.04]')}
            />
          </span>
          {p.hoverImage && !active && (
            <Img image={p.hoverImage} alt="" sizes={sizes} className="scale-[1.03] object-cover opacity-0 transition-[opacity,transform] duration-700 ease-[var(--ease-out-soft)] group-hover:scale-100 group-hover:opacity-100" />
          )}
          <span className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
            {p.badge && (
              <span className="rounded-full bg-paper/92 px-2.5 py-1 text-[0.68rem] font-semibold tracking-[0.04em] text-ink backdrop-blur">{p.badge}</span>
            )}
            {p.has3d && p.badge !== 'View in 3D' && (
              <span className="flex items-center gap-1 rounded-full bg-paper/92 px-2.5 py-1 text-[0.68rem] font-semibold text-ink backdrop-blur">
                <Box className="h-3 w-3" /> 3D
              </span>
            )}
          </span>
        </TransitionLink>

        <div className="absolute right-3 top-3 flex flex-col gap-2">
          <button
            onClick={() => toggleWishlist(p.id, p.name)}
            aria-pressed={saved}
            aria-label={saved ? `Remove ${p.name} from wishlist` : `Save ${p.name} to wishlist`}
            className={clsx(
              'grid h-9 w-9 place-items-center rounded-full bg-paper/92 backdrop-blur transition-[opacity,transform] duration-300 hover:scale-105',
              saved ? 'opacity-100' : 'opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100',
            )}
          >
            <Heart className={clsx('h-[17px] w-[17px]', saved && 'fill-clay text-clay')} strokeWidth={1.6} />
          </button>
          {showCompare && (
            <button
              onClick={() => toggleCompare(p.id, p.name)}
              aria-pressed={comparing}
              aria-label={comparing ? `Remove ${p.name} from compare` : `Add ${p.name} to compare`}
              className={clsx(
                'hidden h-9 w-9 place-items-center rounded-full backdrop-blur sm:grid transition-[opacity,transform] duration-300 hover:scale-105',
                comparing ? 'bg-accent text-white opacity-100' : 'bg-paper/92 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100',
              )}
            >
              <GitCompareArrows className="h-[16px] w-[16px]" strokeWidth={1.6} />
            </button>
          )}
        </div>

        <button
          onClick={() => setQuick(true)}
          onPointerEnter={() => void loadQuickView()}
          aria-haspopup="dialog"
          aria-label={`Quick view: ${p.name}`}
          className="absolute bottom-2.5 right-2.5 flex h-10 w-10 items-center justify-center gap-2 rounded-full bg-paper/92 text-[0.86rem] font-medium shadow-[0_8px_24px_-12px_rgb(0_0_0/0.4)] backdrop-blur transition-[opacity,translate,background-color,color] duration-300 ease-[var(--ease-out-soft)] hover:bg-ink hover:text-paper focus-visible:translate-y-0 focus-visible:opacity-100 lg:inset-x-3 lg:bottom-3 lg:right-3 lg:h-11 lg:w-auto lg:translate-y-2 lg:opacity-0 lg:group-hover:translate-y-0 lg:group-hover:opacity-100"
        >
          <Eye className="h-[17px] w-[17px]" strokeWidth={1.6} />
          <span className="hidden lg:inline">Quick view</span>
        </button>
      </div>

      <div className="grid gap-1.5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
          <h3 className="min-w-0 text-[0.98rem] font-medium leading-snug">
            <TransitionLink href={href} className="hover:text-accent">
              {p.name}
            </TransitionLink>
          </h3>
          {p.ratingCount > 0 && (
            <span className="flex shrink-0 items-center gap-1 text-[0.78rem] text-muted sm:mt-[3px]">
              <Stars value={p.ratingAvg} size={11} /> <span className="tabular">({p.ratingCount})</span>
            </span>
          )}
        </div>
        {p.material && <p className="-mt-1 text-[0.82rem] text-muted">{p.material}</p>}
        <Price price={p.price} mrp={p.mrp} size="sm" />
        {p.swatches.length > 1 && (
          <div className="mt-1 flex items-center gap-1.5" role="group" aria-label="Finishes">
            {p.swatches.slice(0, 5).map((s, i) => (
              <button
                key={s.id}
                onMouseEnter={() => s.image && setSwatch(i)}
                onFocus={() => s.image && setSwatch(i)}
                onClick={() => setSwatch(swatch === i ? null : i)}
                aria-label={s.value}
                title={s.value}
                aria-pressed={shownSwatch === i}
                className={clsx('h-[18px] w-[18px] rounded-full border border-black/10 ring-offset-2 ring-offset-paper transition-shadow', shownSwatch === i && 'ring-1 ring-ink')}
                style={{ background: s.hex ?? '#ddd' }}
              />
            ))}
            {p.swatches.length > 5 && <span className="text-[0.75rem] text-muted">+{p.swatches.length - 5}</span>}
          </div>
        )}
      </div>
      {quick && <QuickView product={p} finish={active?.value ?? null} onClose={closeQuick} />}
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="grid gap-3">
      <div className="skeleton aspect-[4/5] rounded-[1.1rem]" />
      <div className="skeleton h-4 w-3/4" />
      <div className="skeleton h-4 w-1/3" />
    </div>
  );
}
