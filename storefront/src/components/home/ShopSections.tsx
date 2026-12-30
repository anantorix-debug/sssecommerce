import { ArrowRight, BadgePercent, Store, Truck } from 'lucide-react';
import Link from 'next/link';
import { inr } from '@/lib/format';
import type { Img as ImgData, ProductCard as Card } from '@/lib/types';
import { ProductRail } from '../product/ProductRail';
import { ButtonLink } from '../ui/Button';
import { Img } from '../ui/Img';
import { SectionHeader } from '../ui/misc';
import { ScrollScene } from '../motion/ScrollScene';

/** Shop-style home sections: category tiles, deals, brands and a wide offer banner. */

interface CategoryTile { name: string; slug: string; href: string; image: ImgData | null; count: number; fromPrice: number | null }

/**
 * Bento grid of large photo tiles. Desktop: 4 columns, the first category takes a 2×2 block and the
 * last few widen so every row ends flush whatever the count. Phone: 2 columns, the first tile (and an
 * odd one out at the end) spans both. One or two categories get one wide band each.
 */
function bentoSpans(n: number) {
  if (n <= 2) return Array.from({ length: n }, () => 'lg:col-span-4 lg:row-span-2 col-span-2 aspect-[16/10] lg:aspect-auto');
  const wide = (4 - ((n + 3) % 4)) % 4; // widen this many tiles at the end so the last row fills
  return Array.from({ length: n }, (_, i) => {
    const phone = i === 0 || (i === n - 1 && (n - 1) % 2 === 1) ? 'col-span-2 aspect-[16/10]' : 'aspect-[4/5]';
    const desk = i === 0 ? 'lg:col-span-2 lg:row-span-2' : i >= n - wide ? 'lg:col-span-2' : '';
    return `${phone} lg:aspect-auto ${desk}`;
  });
}

export function CategoryTiles({ data }: { data: { eyebrow?: string; title?: string; categories: CategoryTile[] } }) {
  if (!data.categories?.length) return null;
  const spans = bentoSpans(data.categories.length);
  return (
    <ScrollScene className="container-x pt-14 lg:pt-24" aria-label={data.title || 'Shop by category'}>
      <SectionHeader eyebrow={data.eyebrow} title={data.title || 'Shop by category'} className="reveal" action={<Link href="/shop" className="link-underline text-[0.92rem] font-medium">All furniture</Link>} />
      <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:mt-10 lg:grid-cols-4 lg:auto-rows-[clamp(15rem,19vw,19rem)] lg:gap-5">
        {data.categories.map((c, i) => (
          <Link
            key={c.slug}
            href={c.href}
            data-clip
            className={`group relative isolate overflow-hidden rounded-[1.25rem] bg-paper-2 text-white outline-offset-4 ${spans[i]}`}
          >
            <Img
              image={c.image}
              alt=""
              sizes={data.categories.length <= 2 ? '(min-width: 1440px) 1400px, 100vw' : i === 0 ? '(min-width: 1024px) 50vw, 100vw' : '(min-width: 1024px) 25vw, 50vw'}
              quality={i === 0 || data.categories.length <= 2 ? 85 : 75}
              className="object-cover transition-[scale] duration-[1.2s] ease-[var(--ease-out-soft)] group-hover:scale-[1.06]"
            />
            <div className="absolute inset-0 -z-0 bg-[linear-gradient(180deg,rgb(10_9_8/0)_40%,rgb(10_9_8/0.72)_100%)] transition-opacity duration-500 group-hover:opacity-90" />
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 sm:p-5 lg:p-6">
              <div className="grid gap-1">
                <p className={`font-display leading-[1.05] ${i === 0 ? 'text-[clamp(1.6rem,3vw,2.6rem)]' : 'text-[clamp(1.15rem,1.6vw,1.5rem)]'}`}>{c.name}</p>
                <p className="text-[0.8rem] text-white/80 sm:text-[0.86rem]">
                  {c.count} {c.count === 1 ? 'design' : 'designs'}
                  {c.fromPrice ? ` · from ${inr(c.fromPrice)}` : ''}
                </p>
              </div>
              <span
                aria-hidden
                className={`${i === 0 ? 'grid' : 'hidden sm:grid'} h-10 w-10 shrink-0 place-items-center rounded-full border border-white/40 bg-white/10 backdrop-blur-md transition-[background-color,color,rotate] duration-500 group-hover:-rotate-45 group-hover:bg-white group-hover:text-ink`}
              >
                <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </ScrollScene>
  );
}

export function DealsSection({ data }: { data: { eyebrow?: string; title?: string; subtitle?: string; href?: string; products: Card[] } }) {
  if (!data.products?.length) return null;
  const best = Math.max(...data.products.map((p) => (p.mrp && p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0)));
  return (
    <section className="py-12 lg:py-20">
      <div className="container-x">
        <div className="reveal shine-loop flex flex-wrap items-center justify-between gap-5 rounded-[1.5rem] bg-[linear-gradient(110deg,var(--color-accent-strong),var(--color-accent)_55%,var(--color-clay))] px-6 py-5 text-white lg:px-8">
          <div className="flex items-center gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white/15">
              <BadgePercent className="h-6 w-6" strokeWidth={1.6} />
            </span>
            <div>
              <p className="text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-white/75">{data.eyebrow || 'Deals of the day'}</p>
              <h2 className="display-md text-white"><span className="text-shine">{data.title || `Save up to ${best}% on top brands`}</span></h2>
              {data.subtitle && <p className="mt-1 text-[0.9rem] text-white/80">{data.subtitle}</p>}
            </div>
          </div>
          <Link href={data.href || '/shop'} className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[0.9rem] font-semibold text-accent transition-transform hover:-translate-y-0.5">
            See all deals <ArrowRight className="h-4 w-4" strokeWidth={2} />
          </Link>
        </div>
      </div>
      <ProductRail products={data.products} className="mt-6 lg:mt-8" />
    </section>
  );
}

interface BrandTile { name: string; count: number; image: ImgData | null; href: string }

/** Few brands get wider tiles, so the row always fills. */
const BRAND_COLS = ['', '!grid-cols-1 [&_.shine-hover]:aspect-[16/9] md:[&_.shine-hover]:aspect-[3/1]', 'md:grid-cols-2', 'md:grid-cols-3', 'md:grid-cols-4'];

export function BrandsSection({ data }: { data: { eyebrow?: string; title?: string; subtitle?: string; brands: BrandTile[] } }) {
  if (!data.brands?.length) return null;
  return (
    <section className="bg-paper-2 py-14 lg:py-24">
      <div className="container-x">
        <SectionHeader eyebrow={data.eyebrow || 'Brands we sell'} title={data.title || 'Shop by brand'} subtitle={data.subtitle} className="reveal" />
        <div className={`mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:mt-10 lg:gap-5 ${BRAND_COLS[Math.min(data.brands.length, 4)]}`}>
          {data.brands.map((b, i) => (
            <Link
              key={b.name}
              href={b.href}
              className="reveal group relative block overflow-hidden rounded-[1.25rem] bg-surface"
              style={{ '--reveal-delay': `${i * 80}ms` } as React.CSSProperties}
            >
              <div className="shine-hover relative aspect-[4/3] overflow-hidden">
                <Img image={b.image} sizes="(min-width: 768px) 24vw, 48vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.05]" />
                <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_40%,rgb(10_9_8/0.65))]" />
                <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                  <p className="display-sm text-[1.35rem] leading-tight">{b.name}</p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[0.82rem] text-white/80">
                    {b.count} {b.count === 1 ? 'product' : 'products'} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" strokeWidth={2} />
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

const BANNER_ICONS = { truck: Truck, store: Store, percent: BadgePercent };

export function PromoBanner({ data }: { data: { eyebrow?: string; title: string; body?: string; image?: ImgData | null; icon?: keyof typeof BANNER_ICONS; cta?: { label: string; href: string }; cta2?: { label: string; href: string } } }) {
  const Icon = BANNER_ICONS[data.icon ?? 'truck'] ?? Truck;
  return (
    <section className="container-x py-10 lg:py-14">
      <div className="reveal shine-loop grid grid-cols-[minmax(0,1fr)] overflow-hidden rounded-[1.5rem] bg-ink text-white lg:grid-cols-12 lg:rounded-[2rem]">
        <div className="relative z-10 grid content-center gap-4 p-6 sm:p-10 lg:col-span-7 lg:p-14">
          <span className="flex items-center gap-2 text-[0.78rem] font-semibold uppercase tracking-[0.14em] text-brass-soft">
            <Icon className="h-4 w-4" strokeWidth={1.8} /> {data.eyebrow || 'Offer'}
          </span>
          <h2 className="display-lg text-white">{data.title}</h2>
          {data.body && <p className="max-w-lg text-[1.02rem] leading-relaxed text-white/75">{data.body}</p>}
          <div className="mt-2 flex flex-wrap gap-3">
            {data.cta?.href && <ButtonLink href={data.cta.href} variant="light">{data.cta.label}</ButtonLink>}
            {data.cta2?.href && (
              <Link href={data.cta2.href} className="inline-flex items-center rounded-full border border-white/35 px-6 py-3 text-[0.95rem] font-medium text-white transition-colors hover:bg-white hover:text-ink">
                {data.cta2.label}
              </Link>
            )}
          </div>
        </div>
        <div className="relative min-h-[240px] lg:col-span-5">
          {data.image ? (
            <>
              <Img image={data.image} sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" />
              <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--color-ink),transparent_45%)] max-lg:bg-[linear-gradient(180deg,var(--color-ink),transparent_45%)]" />
            </>
          ) : (
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_40%,var(--color-accent),transparent_60%)] opacity-70" />
          )}
        </div>
      </div>
    </section>
  );
}
