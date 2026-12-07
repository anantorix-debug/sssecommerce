/**
 * Fills the storefront's Rooms, Collections and home page from the live catalogue:
 *   - rooms, each linked to the products of its categories
 *   - collections, matched on product names (e.g. "sheesham", "recliner")
 *   - home page sections: rooms, product rails and a collection story (only added if missing)
 * Pictures come from each set's highest-priced live product. Re-running updates links, never duplicates.
 *
 *   npx tsx scripts/setup-storefront.ts            dry run: counts only
 *   npx tsx scripts/setup-storefront.ts --apply    writes
 * Afterwards save any room or collection in admin (or PATCH it) so the storefront cache refreshes.
 */
import { Prisma, PrismaClient } from '@prisma/client';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

if (existsSync(resolve('.env'))) process.loadEnvFile(resolve('.env'));
const prisma = new PrismaClient();
const apply = process.argv.includes('--apply');

const ROOMS = [
  { slug: 'living-room', name: 'Living room', tagline: 'Sofas, recliners, coffee tables and TV units', categories: ['living', 'sofas-and-recliners'] },
  { slug: 'bedroom', name: 'Bedroom', tagline: 'Beds, mattresses and bedside storage', categories: ['bedroom-and-mattresses', 'mattresses'] },
  { slug: 'dining-room', name: 'Dining room', tagline: 'Dining sets, tables and chairs', categories: ['dining-room'] },
  { slug: 'study-and-office', name: 'Study and office', tagline: 'Desks, office chairs and bookshelves', categories: ['study', 'institutional-business'] },
  { slug: 'storage', name: 'Storage', tagline: 'Wardrobes, cabinets, shoe racks and shelves', categories: ['storage-furniture'] },
  { slug: 'outdoor', name: 'Outdoor', tagline: 'Balcony and garden furniture', categories: ['outdoor-furniture'] },
];

const COLLECTIONS = [
  { slug: 'solid-wood', name: 'Solid wood', match: 'sheesham|teak|solid wood|mango wood|acacia', tagline: 'Sheesham, teak, mango and acacia wood pieces', intro: 'Furniture made from solid wood: beds, tables, cabinets and seating with real grain and weight.' },
  { slug: 'recliners-and-sofa-beds', name: 'Recliners and sofa beds', match: 'recliner|sofa cum bed', tagline: 'Sit back, or sleep over', intro: 'Recliners for the living room and sofa cum beds for the guest who stays the night.' },
  { slug: 'dining-sets', name: 'Dining sets', match: 'dining set|dining table', tagline: 'Tables for two, four, six or more', intro: 'Dining sets and tables in wood and other finishes, sized for every home.' },
  { slug: 'work-from-home', name: 'Work from home', match: 'office chair|study table|desk', tagline: 'Desks and chairs for long days', intro: 'Study tables, desks and office chairs for a home office that works.' },
  { slug: 'lamps-and-lighting', name: 'Lamps and lighting', match: 'lamp|chandelier|pendant light|wall light', tagline: 'Floor, table, wall and ceiling lights', intro: 'Lamps and lights to finish a room, from bedside to ceiling.' },
];

async function heroOf(where: Prisma.ProductWhereInput, skip = 0) {
  const p = await prisma.product.findFirst({
    where: { ...where, status: 'ACTIVE', media: { some: { role: 'GALLERY' } } },
    orderBy: { minPrice: 'desc' },
    skip,
    select: { media: { where: { role: 'GALLERY' }, orderBy: { sort: 'asc' }, take: 1, select: { media: { select: { storageKey: true } } } } },
  });
  return p?.media[0]?.media.storageKey ?? null;
}

async function main() {
  // Rooms
  for (const [sort, r] of ROOMS.entries()) {
    const cats = await prisma.category.findMany({ where: { slug: { in: r.categories } }, select: { id: true } });
    const ids = cats.map((c) => c.id);
    const where: Prisma.ProductWhereInput = { OR: [{ categoryId: { in: ids } }, { category: { parentId: { in: ids } } }] };
    const products = await prisma.product.findMany({ where, select: { id: true } });
    const live = await prisma.product.count({ where: { ...where, status: 'ACTIVE' } });
    console.log(`Room ${r.name}: ${products.length} products (${live} live)`);
    if (!apply || !live) continue;
    const heroKey = await heroOf(where);
    const intro = `Everything for the ${r.name.toLowerCase()} from SSS Furniture, delivered and installed by our own team from Salem.`;
    const room = await prisma.room.upsert({ where: { slug: r.slug }, update: { heroKey, sort }, create: { slug: r.slug, name: r.name, tagline: r.tagline, intro, heroKey, sort } });
    await prisma.productRoom.createMany({ data: products.map((p) => ({ productId: p.id, roomId: room.id })), skipDuplicates: true });
  }

  // Collections
  for (const [sort, c] of COLLECTIONS.entries()) {
    const rows = await prisma.$queryRaw<{ id: string }[]>`select id from "Product" where name ~* ${c.match} order by "minPrice" desc`;
    const where: Prisma.ProductWhereInput = { id: { in: rows.map((r) => r.id) } };
    const live = await prisma.product.count({ where: { ...where, status: 'ACTIVE' } });
    console.log(`Collection ${c.name}: ${rows.length} products (${live} live)`);
    if (!apply || !live) continue;
    const heroKey = await heroOf(where);
    const col = await prisma.collection.upsert({
      where: { slug: c.slug },
      update: { heroKey, sort },
      create: { slug: c.slug, name: c.name, tagline: c.tagline, intro: c.intro, heroKey, sort, status: 'ACTIVE' },
    });
    await prisma.collectionProduct.createMany({ data: rows.map((r, i) => ({ collectionId: col.id, productId: r.id, sort: i })), skipDuplicates: true });
  }

  // Home page sections, added once (each keeps its id so a re-run finds it)
  const home = await prisma.contentPage.findUnique({ where: { slug: 'home' } });
  if (!home) return console.log('No home page found; skipped home sections.');
  const blocks = (home.blocks as unknown as { id: string; type: string; data: Record<string, unknown> }[]) ?? [];
  const has = (id: string) => blocks.some((b) => b.id === id);
  const woodWhere: Prisma.ProductWhereInput = { collections: { some: { collection: { slug: 'solid-wood' } } } };
  const add: Record<string, { id: string; type: string; data: Record<string, unknown> }> = {
    rooms: { id: 'rooms', type: 'ROOMS', data: { eyebrow: 'Shop by room', title: 'Furnish one room at a time' } },
    'rail-new': { id: 'rail-new', type: 'PRODUCT_RAIL', data: { eyebrow: 'Just in', title: 'New arrivals', source: 'new', limit: 12, href: '/shop?sort=new' } },
    'story-wood': {
      id: 'story-wood', type: 'COLLECTION_STORY',
      data: { eyebrow: 'The collection', title: 'Solid wood, made to last', body: 'Beds, dining tables, cabinets and seating in sheesham, teak, mango and acacia wood. Delivered and installed by our own team.', collectionSlug: 'solid-wood', imageKey: apply ? await heroOf(woodWhere) : null, secondaryImageKey: apply ? await heroOf(woodWhere, 1) : null },
    },
    'rail-recliners': { id: 'rail-recliners', type: 'PRODUCT_RAIL', data: { eyebrow: 'Collection', title: 'Recliners and sofa beds', source: 'collection', collectionSlug: 'recliners-and-sofa-beds', limit: 12, href: '/collections/recliners-and-sofa-beds' } },
    'rail-dining': { id: 'rail-dining', type: 'PRODUCT_RAIL', data: { eyebrow: 'Collection', title: 'Dining sets', source: 'collection', collectionSlug: 'dining-sets', limit: 12, href: '/collections/dining-sets' } },
    'rail-lighting': { id: 'rail-lighting', type: 'PRODUCT_RAIL', data: { eyebrow: 'Finishing touches', title: 'Lamps and lighting', source: 'collection', collectionSlug: 'lamps-and-lighting', limit: 12, href: '/collections/lamps-and-lighting' } },
  };
  // Order: hero, promise, rooms, new arrivals, wood story, recliners, materials, dining, lighting, newsletter
  const order = ['hero', 'promise', 'rooms', 'rail-new', 'story-wood', 'rail-recliners', 'materials', 'rail-dining', 'rail-lighting', 'newsletter'];
  const byId = new Map(blocks.map((b) => [b.id, b]));
  for (const [id, b] of Object.entries(add)) if (!has(id)) byId.set(id, b);
  const next = [...order.filter((id) => byId.has(id)).map((id) => byId.get(id)!), ...blocks.filter((b) => !order.includes(b.id))];
  console.log(`Home: ${next.length - blocks.length} sections to add (${Object.keys(add).filter((id) => !has(id)).join(', ') || 'none'})`);
  if (apply) await prisma.contentPage.update({ where: { id: home.id }, data: { blocks: next as unknown as Prisma.InputJsonValue } });
  if (!apply) console.log('Dry run. Add --apply to write.');
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
