/**
 * Fills what publishing needs on products added by import-draft-products.ts (slug "imp-…"):
 *   - a plain factual description, only where it is still the import's placeholder text
 *   - alt text (the product's name) on its images, only where alt text is empty
 * Never changes prices, names, status, or anything someone has already written.
 *
 *   npx tsx scripts/finish-catalogue.ts            dry run: counts and examples
 *   npx tsx scripts/finish-catalogue.ts --apply    writes the changes
 *   add --stock 1000         every product (all, not only imported) holds at least 1000 in stock
 *   add --category-images    categories without a picture get one from their products
 */
import { PrismaClient } from '@prisma/client';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

if (existsSync(resolve('.env'))) process.loadEnvFile(resolve('.env'));

const prisma = new PrismaClient();
const apply = process.argv.includes('--apply');
const PLACEHOLDER = 'Description to be added.';
const MIN_DESCRIPTION = 40; // publishProblems() in src/admin/publishable.ts
const MIN_REAL_PRICE = 100 * 100; // paise: below Rs 100 is a placeholder price
const stockArg = process.argv.indexOf('--stock');
const stockTarget = stockArg > -1 ? Number(process.argv[stockArg + 1]) : 0;
if (stockArg > -1 && !(stockTarget > 0)) throw new Error('--stock needs a positive number, e.g. --stock 1000');

function describe(name: string, brand: string | null, category: string | null) {
  const by = brand && brand !== 'SSS Furniture' ? ` by ${brand}` : '';
  const range = category ? `our ${category} range` : 'our range';
  let text = `${name}${by}. Part of ${range} at SSS Furniture.`;
  if (text.length < MIN_DESCRIPTION) text += ' Ask us about delivery and availability.';
  return text;
}

async function main() {
  const products = await prisma.product.findMany({
    where: { slug: { startsWith: 'imp-' } },
    select: {
      id: true, name: true, brand: true, description: true, variants: { select: { price: true } },
      category: { select: { name: true } },
      media: { select: { media: { select: { id: true, kind: true, altText: true } } } },
    },
  });

  // Products on a placeholder price (under Rs 100) keep the short placeholder description: publishing needs
  // 40+ characters, so they cannot go live (even by bulk publish) until someone edits them and sets a price.
  const descriptions = products.filter((p) => p.description.trim() === PLACEHOLDER && p.variants.every((v) => v.price >= MIN_REAL_PRICE));
  const alts = products.flatMap((p) =>
    p.media.filter((m) => m.media.kind === 'IMAGE' && !m.media.altText?.trim()).map((m) => ({ id: m.media.id, alt: p.name.slice(0, 200) })),
  );

  console.log(`${products.length} imported products`);
  console.log(`${descriptions.length} placeholder descriptions${apply ? '' : ' would be written'}, e.g.:`);
  for (const p of descriptions.slice(0, 3)) console.log(`  "${describe(p.name, p.brand, p.category?.name ?? null)}"`);
  console.log(`${alts.length} images without alt text${apply ? '' : ' would get the product name'}`);
  if (!apply) {
    if (process.argv.includes('--category-images')) await categoryImages();
    console.log('Dry run. Add --apply to write.');
    return;
  }

  let n = 0;
  for (const p of descriptions) {
    await prisma.product.update({ where: { id: p.id }, data: { description: describe(p.name, p.brand, p.category?.name ?? null) } });
    if (++n % 500 === 0) console.log(`  ${n} descriptions…`);
  }
  // One asset can sit on several products; the first product's name wins.
  const seen = new Set<string>();
  let a = 0;
  for (const m of alts) {
    if (seen.has(m.id)) continue;
    seen.add(m.id);
    await prisma.mediaAsset.update({ where: { id: m.id }, data: { altText: m.alt } });
    if (++a % 2000 === 0) console.log(`  ${a} alt texts…`);
  }
  console.log(`Wrote ${n} descriptions and ${a} alt texts.`);
  if (stockTarget) await topUpStock(stockTarget);
  if (process.argv.includes('--category-images')) await categoryImages();
}

/** --stock N: every variant of every product holds at least N at the main location (logged as ADJUSTMENT). */
async function topUpStock(target: number) {
  // A shop with no stock location yet gets the Salem showroom (the name prisma/seed.ts uses).
  const location = (await prisma.location.findFirst({ where: { isActive: true }, orderBy: { createdAt: 'asc' } }))
    ?? (await prisma.location.create({ data: { name: 'Salem showroom and workshop', city: 'Salem' } }));
  const variants = await prisma.variant.findMany({ select: { id: true, inventory: { where: { locationId: location.id }, select: { onHand: true } } } });
  let changed = 0;
  for (const v of variants) {
    const onHand = v.inventory[0]?.onHand ?? 0;
    if (onHand >= target) continue;
    await prisma.$transaction([
      prisma.inventoryLevel.upsert({
        where: { variantId_locationId: { variantId: v.id, locationId: location.id } },
        create: { variantId: v.id, locationId: location.id, onHand: target },
        update: { onHand: target },
      }),
      prisma.stockMovement.create({ data: { variantId: v.id, locationId: location.id, type: 'ADJUSTMENT', quantity: target - onHand, reason: 'Always in stock: topped up by finish-catalogue' } }),
    ]);
    changed++;
  }
  console.log(`Stock: ${changed} of ${variants.length} variants topped up to ${target} at ${location.name}.`);
}

/** --category-images: a category without a picture gets the main photo of its highest-priced live product. */
async function categoryImages() {
  const cats = await prisma.category.findMany({ where: { imageKey: null }, select: { id: true, name: true } });
  let set = 0;
  for (const c of cats) {
    const p = await prisma.product.findFirst({
      where: { categoryId: c.id, status: 'ACTIVE', media: { some: { role: 'GALLERY' } } },
      orderBy: { minPrice: 'desc' },
      select: { media: { where: { role: 'GALLERY' }, orderBy: { sort: 'asc' }, take: 1, select: { media: { select: { storageKey: true } } } } },
    });
    const key = p?.media[0]?.media.storageKey;
    if (!key) continue;
    if (apply) await prisma.category.update({ where: { id: c.id }, data: { imageKey: key } });
    set++;
  }
  console.log(`Category pictures: ${set} of ${cats.length} categories without one${apply ? ' now have one' : ' would get one'}.`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
