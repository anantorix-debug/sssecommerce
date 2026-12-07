/**
 * Loads products into the shop as DRAFTS: name, category, brand, price and MRP only.
 * No photos, no descriptions, no links to other sites. Nothing shows on the storefront
 * until someone checks each product in the admin, adds photos and publishes it.
 *
 *   npx tsx scripts/import-draft-products.ts --file products.json             dry run
 *   npx tsx scripts/import-draft-products.ts --file products.json --apply     imports as drafts (skips SKUs already there)
 *   add --publish to make them live straight away (with --remove: also removes published ones)
 *   npx tsx scripts/import-draft-products.ts --remove [--apply]               removes every DRAFT it added
 *
 * products.json: [{ name, sku, price, mrp, availability, l1, l2 }]  (prices in rupees)
 * Everything it adds is tagged: slug "imp-…", SKU "IMP-…". --remove only deletes products still in DRAFT.
 */
import { PrismaClient } from '@prisma/client';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

if (existsSync(resolve('.env'))) process.loadEnvFile(resolve('.env'));

const prisma = new PrismaClient();
const apply = process.argv.includes('--apply');
const publish = process.argv.includes('--publish');
const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : undefined;
};
const SLUG = 'imp-';
const CAT_NOTE = 'Created by the draft product import.';

interface Row { name: string; sku: string; price: number; mrp: number | null; availability?: string; l1: string; l2: string }

const slugify = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function category(name: string, parentId: string | null, cache: Map<string, string>) {
  const key = `${parentId ?? ''}/${name}`;
  if (cache.has(key)) return cache.get(key)!;
  const slug = `${slugify(name)}${parentId ? '-' + parentId.slice(0, 4) : ''}`;
  // Match by name, or by slug: "Lighting & Decor" and an existing "Lighting and decor" share a slug.
  const found = await prisma.category.findFirst({ where: { name: { equals: name, mode: 'insensitive' }, parentId } })
    ?? await prisma.category.findFirst({ where: { slug, parentId } });
  const id = found?.id ?? (apply
    ? (await prisma.category.create({ data: { name, parentId, description: CAT_NOTE, slug } })).id
    : `new:${name}`);
  cache.set(key, id);
  return id;
}

async function importAll(file: string) {
  const rows = JSON.parse(await readFile(resolve(file), 'utf8')) as Row[];
  console.log(`${rows.length} products in ${file}${apply ? '' : ' (dry run, add --apply to import)'}`);
  const cats = new Map<string, string>();
  const location = apply ? await prisma.location.findFirst({ where: { isActive: true }, orderBy: { createdAt: 'asc' } }) : null;
  let done = 0, skipped = 0, failed = 0;

  for (const r of rows) {
    const sku = `IMP-${r.sku}`;
    if (!r.price || !r.name) { skipped++; continue; }
    if (await prisma.variant.findUnique({ where: { sku }, select: { id: true } })) { skipped++; continue; }
    try {
      const parent = await category(r.l1 || 'Other', null, cats);
      const categoryId = r.l2 && r.l2 !== r.l1 ? await category(r.l2, parent.startsWith('new:') ? null : parent, cats) : parent;
      if (!apply) { done++; continue; }
      const cut = r.name.lastIndexOf(' - ');
      const name = cut > 0 ? r.name.slice(0, cut).trim() : r.name.trim();
      const brand = cut > 0 ? r.name.slice(cut + 3).trim() : 'SSS Furniture';
      const price = Math.round(r.price * 100);
      const mrp = r.mrp && r.mrp > r.price ? Math.round(r.mrp * 100) : null;
      const product = await prisma.product.create({
        data: {
          name, slug: `${SLUG}${slugify(name).slice(0, 70)}-${r.sku}`, status: publish ? 'ACTIVE' : 'DRAFT', publishedAt: publish ? new Date() : null, categoryId, brand,
          description: 'Description to be added.', minPrice: price,
          variants: { create: { sku, title: 'Standard', price, mrp, isDefault: true } },
        },
        include: { variants: true },
      });
      if (location) await prisma.inventoryLevel.create({ data: { variantId: product.variants[0].id, locationId: location.id, onHand: 0 } });
      done++;
      if (done % 200 === 0) console.log(`  ${done} imported…`);
    } catch (err) {
      failed++;
      console.error(`  ! ${r.name}: ${(err as Error).message}`);
    }
  }
  const newCats = [...cats.values()].filter((v) => v.startsWith('new:')).length;
  console.log(`${apply ? 'Imported' : 'Would import'} ${done} draft products; skipped ${skipped}; failed ${failed}.${apply ? '' : ` ${newCats} new categories would be made.`}`);
}

async function removeAll() {
  const products = await prisma.product.findMany({ where: { slug: { startsWith: SLUG }, ...(publish ? {} : { status: 'DRAFT' }) }, select: { id: true } });
  console.log(`${products.length} draft products${apply ? '' : ' would be removed (add --apply)'}`);
  if (!apply) return;
  const ids = products.map((p) => p.id);
  await prisma.inventoryLevel.deleteMany({ where: { variant: { productId: { in: ids } } } });
  await prisma.product.deleteMany({ where: { id: { in: ids }, variants: { none: { orderItems: { some: {} } } } } });
  const cats = await prisma.category.findMany({ where: { description: CAT_NOTE, products: { none: {} } }, select: { id: true, parentId: true } });
  for (const c of [...cats.filter((c) => c.parentId), ...cats.filter((c) => !c.parentId)])
    await prisma.category.delete({ where: { id: c.id } }).catch(() => undefined);
  console.log('Removed.');
}

(process.argv.includes('--remove') ? removeAll() : importAll(arg('--file') ?? (() => { throw new Error('Pass --file <products.json>.'); })()))
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
