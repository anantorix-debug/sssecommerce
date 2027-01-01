import type { Metadata } from 'next';
import { Fragment } from 'react';
import { BrandBand } from '@/components/home/BrandBand';
import { ColourSpotlight, type SpotlightData } from '@/components/home/ColourSpotlight';
import { HeroBuild } from '@/components/home/HeroBuild';
import { RoomBuild, SOFA_BUILD, TEAK_BUILD } from '@/components/home/RoomBuild';
import { Sofa3D, type Sofa3DData } from '@/components/home/Sofa3D';
import { MaterialsPrism } from '@/components/home/MaterialsPrism';
import { PromiseStack } from '@/components/home/PromiseStack';
import { Depth3D } from '@/components/motion/Depth3D';
import { RoomChapters, type Chapter } from '@/components/home/RoomChapters';
import {
  CollectionStory,
  GuidesSection,
  LookSection,
  NewsletterSection,
  RailSection,
  ReviewsSection,
  RoomsSection,
  ShowroomSection,
} from '@/components/home/Sections';
import { BrandsSection, CategoryTiles, DealsSection, PromoBanner } from '@/components/home/ShopSections';
import { api } from '@/lib/api';
import type { Block, ProductCard, ProductDetail, ProductList, PublicSettings } from '@/lib/types';
import { urlImg } from '@/components/ui/Img';

interface Cat {
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  productCount: number;
  children?: Cat[];
}

const CHAPTER_LINES: Record<string, string> = {
  sofas: 'Fabric sofas in five colours, made to order in Salem.',
  beds: 'Solid wooden beds from Salem makers, in the size your room needs.',
  wardrobes: 'Sliding, hinged and mirrored wardrobes that keep every room tidy.',
  mattresses: 'Nilkamal, Repose and Peps mattresses in single and double sizes.',
  'bedroom-storage': 'Dressing tables with mirrors, shelves and drawers.',
};

/** One full-screen chapter per sub-category that has products: its photo, count and lowest price. */
const CHAPTER_IMAGES: Record<string, string> = {
  mattresses: '/images/home/ch-mattresses.webp',
  wardrobes: '/images/home/ch-wardrobes.webp',
  'bedroom-storage': '/images/home/ch-bedroom-storage.webp',
};

async function roomChapters(): Promise<Chapter[]> {
  const cats = await api<Cat[]>('/store/categories', { tags: ['categories', 'nav'] }).catch(() => []);
  const leaves = cats.flatMap((top) =>
    (top.children ?? []).filter((c) => c.productCount > 0).map((c, i) => ({ top, c, parentImage: i === 0 ? top.image : null })),
  );
  const out = await Promise.all(
    leaves.map(async ({ top, c, parentImage }) => {
      const cheapest = await api<ProductList>(`/store/products?category=${encodeURIComponent(c.slug)}&sort=price-asc&pageSize=1`, { tags: ['products'] }).catch(() => null);
      const first = cheapest?.items[0];
      // A wide room photo of our own for chapters whose category has none, so the full-screen panel stays sharp.
      const wide = CHAPTER_IMAGES[c.slug];
      const image = urlImg(c.image ?? parentImage ?? wide ?? null, c.name) ?? first?.image ?? null;
      if (!image) return null;
      return {
        key: c.slug,
        title: c.name,
        line: CHAPTER_LINES[c.slug] ?? (c.description ?? '').split('. ')[0],
        href: `/shop/${top.slug}/${c.slug}`,
        count: c.productCount,
        fromPrice: first?.price ?? null,
        image,
      } satisfies Chapter;
    }),
  );
  return out.filter((x): x is Chapter => x !== null);
}

/** The first sofa with several colours, one studio photo per colour. */
async function spotlight(list: ProductCard[]): Promise<SpotlightData | null> {
  const pick = list.find((p) => p.category.slug === 'sofas' && p.swatches.length >= 3);
  if (!pick) return null;
  const d = await api<ProductDetail>(`/store/products/${encodeURIComponent(pick.slug)}`, { tags: ['products'] }).catch(() => null);
  if (!d) return null;
  const opt = (name: string) => d.options.find((o) => o.name.toLowerCase().startsWith(name));
  const colours = (opt('colour')?.values ?? []).flatMap((v) => {
    const m = d.media.find((x) => x.optionValueId === v.id && x.role === 'GALLERY') ?? d.media.find((x) => x.optionValueId === v.id);
    return m ? [{ name: v.value, image: m }] : [];
  });
  if (colours.length < 3) return null;
  const def = d.variants.find((v) => v.isDefault) ?? d.variants[0];
  return {
    name: d.name,
    slug: d.slug,
    price: def.price,
    mrp: def.mrp,
    warrantyMonths: d.warrantyMonths,
    fabrics: opt('fabric')?.values.map((v) => v.value) ?? [],
    cushions: opt('cushion')?.values.map((v) => v.value) ?? [],
    colours,
  };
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

/** The sofa the 3D model was made from, with its live default price. */
async function sofa3dData(): Promise<Sofa3DData | null> {
  const d = await api<ProductDetail>('/store/products/hartwell-3-seater-fabric-sofa', { tags: ['products'] }).catch(() => null);
  if (!d) return null;
  const v = d.variants.find((x) => x.isDefault) ?? d.variants[0];
  if (!v) return null;
  return { name: d.name, slug: d.slug, price: v.price, mrp: v.mrp ?? null, warrantyMonths: d.warrantyMonths ?? 12 };
}

export default async function HomePage() {
  const [home, settings, picks] = await Promise.all([
    api<Home>('/store/home', { tags: ['home', 'products'] }),
    api<PublicSettings>('/store/settings', { tags: ['settings'] }),
    api<ProductList>('/store/products?sort=new&pageSize=48', { tags: ['products'] }).catch(() => null),
  ]);
  const [chapters, spot, sofa3d] = await Promise.all([roomChapters(), spotlight(picks?.items ?? []), sofa3dData()]);
  return (
    <>
      <Depth3D />
      {home.blocks.map((b) => {
        const d = b.data as never;
        switch (b.type) {
          case 'HERO':
            return (
              <Fragment key={b.id}>
                <div data-depth="out">
                  {/* Our own teak sofa room replaces the stock photo for now; the words still come from the admin panel. */}
                  <HeroBuild data={d} />
                </div>
                <BrandBand />
                <RoomBuild />
              </Fragment>
            );
          case 'CATEGORY_TILES':
            return (
              <Fragment key={b.id}>
                <div data-depth="in">
                  <CategoryTiles data={d} />
                </div>
                {chapters.length >= 2 && <RoomChapters chapters={chapters} />}
              </Fragment>
            );
          case 'DEALS':
            return (
              <Fragment key={b.id}>
                <div data-depth="in">
                  <DealsSection data={d} />
                </div>
                <RoomBuild config={SOFA_BUILD} />
                {spot && <ColourSpotlight data={spot} />}
              </Fragment>
            );
          case 'BRANDS':
            return (
              <Fragment key={b.id}>
                {sofa3d && <Sofa3D data={sofa3d} />}
                <div data-depth="in">
                  <BrandsSection data={d} />
                </div>
              </Fragment>
            );
          case 'PROMO_BANNER':
            return (
              <Fragment key={b.id}>
                <RoomBuild config={TEAK_BUILD} />
                <div data-depth="in">
                  <PromoBanner data={d} />
                </div>
              </Fragment>
            );
          case 'ROOMS':
            return (
              <div key={b.id} data-depth="in">
                <RoomsSection data={d} />
              </div>
            );
          case 'COLLECTION_STORY':
            return (
              <div key={b.id} data-depth="in">
                <CollectionStory data={d} />
              </div>
            );
          case 'LOOK':
            return (
              <div key={b.id} data-depth="in">
                <LookSection data={d} />
              </div>
            );
          case 'PRODUCT_RAIL':
            return (
              <div key={b.id} data-depth="in">
                <RailSection data={d} />
              </div>
            );
          case 'MATERIALS':
            return <MaterialsPrism key={b.id} data={d} />;
          case 'PROMISE':
            return <PromiseStack key={b.id} data={d} />;
          case 'REVIEWS':
            return (
              <div key={b.id} data-depth="in">
                <ReviewsSection data={d} />
              </div>
            );
          case 'GUIDES':
            return (
              <div key={b.id} data-depth="in">
                <GuidesSection data={d} />
              </div>
            );
          case 'NEWSLETTER':
            return (
              <Fragment key={b.id}>
                <div data-depth="in">
                  <ShowroomSection store={settings.store} />
                </div>
                <div data-depth="in">
                  <NewsletterSection data={d} />
                </div>
              </Fragment>
            );
          default:
            return null;
        }
      })}
    </>
  );
}
