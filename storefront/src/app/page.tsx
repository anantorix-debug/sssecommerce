import type { Metadata } from 'next';
import { Fragment } from 'react';
import { BrandBand } from '@/components/home/BrandBand';
import { Hero } from '@/components/home/Hero';
import { Showroom3D } from '@/components/home/Showroom3D';
import {
  CollectionStory,
  GuidesSection,
  LookSection,
  MaterialsSection,
  NewsletterSection,
  PromiseStrip,
  RailSection,
  ReviewsSection,
  RoomsSection,
  ShowroomSection,
} from '@/components/home/Sections';
import { BrandsSection, CategoryTiles, DealsSection, PromoBanner } from '@/components/home/ShopSections';
import { api } from '@/lib/api';
import type { Block, ProductCard, ProductList, PublicSettings } from '@/lib/types';

/** Up to 12 photographed pieces for the 3D showroom, taking turns across categories so the ring mixes sofas, beds and storage. */
function showroomPicks(list: ProductCard[]) {
  const groups = new Map<string, ProductCard[]>();
  for (const p of list) if (p.image) groups.set(p.category.slug, [...(groups.get(p.category.slug) ?? []), p]);
  const out: ProductCard[] = [];
  const queues = [...groups.values()];
  while (out.length < 12 && queues.some((q) => q.length)) for (const q of queues) if (q.length && out.length < 12) out.push(q.shift()!);
  return out;
}

interface Home {
  title: string | null;
  description: string | null;
  blocks: Block[];
}

export async function generateMetadata(): Promise<Metadata> {
  const home = await api<Home>('/store/home', { tags: ['home'] });
  return {
    title: { absolute: home.title ?? 'SSS Furniture | Teak furniture, sofas and home furnishing in Salem' },
    description: home.description ?? undefined,
    alternates: { canonical: '/' },
  };
}

export default async function HomePage() {
  const [home, settings, picks] = await Promise.all([
    api<Home>('/store/home', { tags: ['home', 'products'] }),
    api<PublicSettings>('/store/settings', { tags: ['settings'] }),
    api<ProductList>('/store/products?sort=new&pageSize=48', { tags: ['products'] }).catch(() => null),
  ]);
  const showroom = showroomPicks(picks?.items ?? []);
  return (
    <>
      {home.blocks.map((b) => {
        const d = b.data as never;
        switch (b.type) {
          case 'HERO':
            return (
              <Fragment key={b.id}>
                <Hero data={d} />
                <BrandBand />
                {showroom.length >= 6 && <Showroom3D items={showroom} />}
              </Fragment>
            );
          case 'CATEGORY_TILES':
            return <CategoryTiles key={b.id} data={d} />;
          case 'DEALS':
            return <DealsSection key={b.id} data={d} />;
          case 'BRANDS':
            return <BrandsSection key={b.id} data={d} />;
          case 'PROMO_BANNER':
            return <PromoBanner key={b.id} data={d} />;
          case 'ROOMS':
            return <RoomsSection key={b.id} data={d} />;
          case 'COLLECTION_STORY':
            return <CollectionStory key={b.id} data={d} />;
          case 'LOOK':
            return <LookSection key={b.id} data={d} />;
          case 'PRODUCT_RAIL':
            return <RailSection key={b.id} data={d} />;
          case 'MATERIALS':
            return <MaterialsSection key={b.id} data={d} />;
          case 'PROMISE':
            return <PromiseStrip key={b.id} data={d} />;
          case 'REVIEWS':
            return <ReviewsSection key={b.id} data={d} />;
          case 'GUIDES':
            return <GuidesSection key={b.id} data={d} />;
          case 'NEWSLETTER':
            return (
              <Fragment key={b.id}>
                <ShowroomSection store={settings.store} />
                <NewsletterSection data={d} />
              </Fragment>
            );
          default:
            return null;
        }
      })}
    </>
  );
}
