import { ArrowRight, BadgePercent, Store, Truck } from 'lucide-react';
import Link from 'next/link';
import { inr } from '@/lib/format';
import type { Img as ImgData, ProductCard as Card } from '@/lib/types';
import { ProductRail } from '../product/ProductRail';
import { ButtonLink } from '../ui/Button';
import { Img } from '../ui/Img';
import { SectionHeader } from '../ui/misc';

/** Shop-style home sections: category tiles, deals, brands and a wide offer banner. */

interface CategoryTile { name: string; slug: string; href: string; image: ImgData | null; count: number; fromPrice: number | null }

export function CategoryTiles({ data }: { data: { eyebrow?: string; title?: string; categories: CategoryTile[] } }) {
  if (!data.categories?.length) return null;
  return (
    <section className="container-x pt-14 lg:pt-20">
      <SectionHeader eyebrow={data.eyebrow} title={data.title || 'Shop by category'} className="reveal" action={<Link href="/shop" className="link-underline text-[0.92rem] font-medium">All furniture</Link>} />
      <div className="no-scrollbar -mx-[clamp(1rem,4vw,3rem)] mt-8 flex snap-x gap-4 overflow-x-auto px-[clamp(1rem,4vw,3rem)] pb-2 sm:mx-0 sm:grid sm:grid-cols-[repeat(auto-fill,minmax(210px,1fr))] sm:gap-5 sm:overflow-visible sm:px-0">
        {data.categories.map((c, i) => (
          <Link
            key={c.slug}
            href={c.href}
            className="reveal group grid w-[44vw] shrink-0 snap-start content-start gap-3 rounded-2xl border border-line bg-surface p-3 transition-shadow hover:shadow-[0_10px_30px_-12px_rgb(25_23_20/0.25)] sm:w-auto"
            style={{ '--reveal-delay': `${i * 70}ms` } as React.CSSProperties}
          >
            <div className="shine-hover relative aspect-square overflow-hidden rounded-xl bg-paper-2">
              <Img image={c.image} sizes="(min-width: 640px) 220px, 44vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.06]" />
            </div>
            <div className="grid gap-0.5 px-1 pb-1">
              <p className="flex items-center justify-between gap-2 font-medium">
                {c.name}
                <ArrowRight className="h-4 w-4 text-accent transition-transform group-hover:translate-x-1" strokeWidth={1.8} />
              </p>
              <p className="text-[0.82rem] text-muted">
                {c.count} {c.count === 1 ? 'design' : 'designs'}
                {c.fromPrice ? ` · from ${inr(c.fromPrice)}` : ''}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function DealsSection({ data }: { data: { eyebrow?: string; title?: string; subtitle?: string; href?: string; products: Card[] } }) {
  if (!data.products?.length) return null;
  const best = Math.max(...data.products.map((p) => (p.mrp && p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0)));
  return (
    <section className="py-14 lg:py-20">
      <div className="container-x">
        <div className="reveal shine-loop flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[linear-gradient(110deg,var(--color-accent-strong),var(--color-accent)_55%,var(--color-clay))] px-6 py-5 text-white lg:px-8">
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
      <ProductRail products={data.products} className="mt-8" />
    </section>
  );
}

interface BrandTile { name: string; count: number; image: ImgData | null; href: string }

export function BrandsSection({ data }: { data: { eyebrow?: string; title?: string; subtitle?: string; brands: BrandTile[] } }) {
  if (!data.brands?.length) return null;
  return (
    <section className="bg-paper-2 py-16 lg:py-24">
      <div className="container-x">
        <SectionHeader eyebrow={data.eyebrow || 'Brands we sell'} title={data.title || 'Shop by brand'} subtitle={data.subtitle} className="reveal" />
        <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-4 lg:gap-6">
          {data.brands.map((b, i) => (
            <Link
              key={b.name}
              href={b.href}
              className="reveal group relative block overflow-hidden rounded-2xl bg-surface"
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
      <div className="reveal shine-loop grid rounded-3xl bg-ink text-white lg:grid-cols-12">
        <div className="relative z-10 grid content-center gap-4 p-8 sm:p-10 lg:col-span-7 lg:p-14">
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
        <div className="relative min-h-[220px] lg:col-span-5">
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
