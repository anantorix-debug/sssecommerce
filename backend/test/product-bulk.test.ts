/**
 * Product bulk tools against a running API (npm run dev): CSV import (preview + apply),
 * CSV export and bulk actions. Uses its own TEST-BULK-<run> products and removes them afterwards.
 */
import { PrismaClient } from '@prisma/client';
import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import { hashPassword, newTotpSecret } from '../src/common/crypto';

const API = process.env.API_URL ?? 'http://127.0.0.1:4000/v1';
const prisma = new PrismaClient();
const RUN = randomBytes(3).toString('hex').toUpperCase();
const P = `TEST-BULK-${RUN}`;
const CAT = `Test bulk ${RUN}`;
const QA = { email: 'qa-bot@tests.local', password: 'Qa-Bot-Password-2026', totp: newTotpSecret() };
const VIEWER = { email: 'qa-viewer@tests.local', password: 'Qa-Bot-Password-2026', totp: newTotpSecret() };
const VIEWER_ROLE = 'QA viewer (tests)';

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function totp(secret: string) {
  let bits = 0, value = 0; const bytes: number[] = [];
  for (const ch of secret) { value = (value << 5) | B32.indexOf(ch); bits += 5; if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 255); bits -= 8; } }
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const d = createHmac('sha1', Buffer.from(bytes)).update(c).digest(); const o = d[d.length - 1] & 15;
  return String((d.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}

class Client {
  cookies = new Map<string, string>();
  async req<T = any>(method: string, path: string, body?: unknown) {
    const isForm = body instanceof FormData;
    const res = await fetch(`${API}${path}`, {
      method,
      headers: { 'X-Requested-With': 'fetch', ...(body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}), ...(this.cookies.size ? { Cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ') } : {}) },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
    for (const c of res.headers.getSetCookie()) { const [pair] = c.split(';'); const [k, v] = pair.split('='); if (!v || /Max-Age=0/.test(c)) this.cookies.delete(k); else this.cookies.set(k, v); }
    const type = res.headers.get('content-type') ?? '';
    return { status: res.status, headers: res.headers, data: (type.includes('json') ? await res.json() : await res.text()) as T };
  }
}
async function signIn(who: typeof QA, roleId: string, name: string) {
  const data = { name, roleId, passwordHash: await hashPassword(who.password), totpSecret: who.totp, totpEnabled: true, active: true, failedLogins: 0, lockedUntil: null };
  await prisma.staffUser.upsert({ where: { email: who.email }, update: data, create: { email: who.email, ...data } });
  const c = new Client();
  const login = await c.req('POST', '/admin/auth/login', { email: who.email, password: who.password });
  assert.equal(login.status, 200, JSON.stringify(login.data));
  if (login.data.next === 'verify') assert.equal((await c.req('POST', '/admin/auth/2fa/verify', { code: totp(who.totp) })).status, 200);
  return c;
}
function csvForm(csv: string, fields: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.append(k, v);
  f.append('file', new Blob([csv], { type: 'text/csv' }), 'products.csv');
  return f;
}
const ids = async () => (await prisma.product.findMany({ where: { variants: { some: { sku: { startsWith: P } } } }, select: { id: true } })).map((p) => p.id);

let admin: Client;
let viewer: Client;
let locationId = '';

before(async () => {
  const health = await fetch(`${API}/health`).catch(() => null);
  assert.ok(health?.ok, `API is not running at ${API}. Start it with "npm run dev".`);
  await prisma.rateLimit.deleteMany({ where: { OR: ['loginIp', 'staffLogin', 'otpVerify'].map((p) => ({ key: { startsWith: p } })) } });
  const owner = await prisma.role.findUniqueOrThrow({ where: { name: 'Owner' } });
  const viewerRole = await prisma.role.upsert({ where: { name: VIEWER_ROLE }, update: { permissions: ['catalog.read'] }, create: { name: VIEWER_ROLE, permissions: ['catalog.read'] } });
  admin = await signIn(QA, owner.id, 'QA bot (tests)');
  viewer = await signIn(VIEWER, viewerRole.id, 'QA viewer (tests)');
  locationId = (await prisma.location.findFirstOrThrow({ where: { isActive: true } })).id;
});

after(async () => {
  const variantIds = (await prisma.variant.findMany({ where: { sku: { startsWith: P } }, select: { id: true } })).map((v) => v.id);
  await prisma.stockMovement.deleteMany({ where: { variantId: { in: variantIds } } });
  await prisma.product.deleteMany({ where: { id: { in: await ids() } } });
  await prisma.category.deleteMany({ where: { name: { startsWith: CAT } } });
  await prisma.staffUser.deleteMany({ where: { email: VIEWER.email } }).catch(() => prisma.staffUser.updateMany({ where: { email: VIEWER.email }, data: { active: false } }));
  await prisma.role.deleteMany({ where: { name: VIEWER_ROLE, staff: { none: {} } } }).catch(() => undefined);
  await prisma.staffUser.update({ where: { email: QA.email }, data: { active: false } }).catch(() => undefined);
  await prisma.$disconnect();
});

const CSV = [
  'sku,product_name,variant_title,category,status,price,mrp,stock,description,length_cm,gst_rate',
  `${P}-A1,Bulk Test Sofa ${RUN},Grey,${CAT},Live,"45,000",50000,4,A sturdy three-seater sofa for the bulk import test.,210,18`,
  `${P}-A2,Bulk Test Sofa ${RUN},Blue,${CAT},,47000,50000,2,,,`,
  `${P}-B1,Bulk Test Table ${RUN},,${CAT},,9999,,,,,`,
].join('\n');

describe('product bulk: access', () => {
  it('needs a staff login and catalogue edit rights', async () => {
    assert.equal((await new Client().req('GET', '/admin/product-bulk/export.csv')).status, 401);
    assert.equal((await viewer.req('GET', '/admin/product-bulk/export.csv')).status, 200, 'viewers may export');
    assert.equal((await viewer.req('POST', '/admin/product-bulk/import', csvForm(CSV, {}))).status, 403);
    assert.equal((await viewer.req('POST', '/admin/product-bulk/actions', { ids: [locationId], action: { type: 'delete' } })).status, 403);
  });
});

describe('product bulk: CSV import', () => {
  it('previews without saving, and lists unknown categories as errors', async () => {
    const r = await admin.req('POST', '/admin/product-bulk/import', csvForm(CSV, { dryRun: 'true', locationId }));
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.summary.errors, 3);
    assert.match(r.data.rows[0].errors.join(' '), /does not exist/);
    assert.equal((await ids()).length, 0, 'nothing saved by a preview');
  });

  it('refuses to apply a file with errors', async () => {
    const r = await admin.req('POST', '/admin/product-bulk/import', csvForm(CSV, { dryRun: 'false', locationId }));
    assert.equal(r.status, 400); assert.equal(r.data.code, 'IMPORT_HAS_ERRORS');
    assert.equal((await ids()).length, 0);
  });

  it('creates products as drafts, groups variants by name, sets stock and creates the category', async () => {
    const preview = await admin.req('POST', '/admin/product-bulk/import', csvForm(CSV, { dryRun: 'true', locationId, createCategories: 'true' }));
    assert.deepEqual({ ...preview.data.summary, newCategories: undefined }, { rows: 3, newProducts: 2, newVariants: 3, updated: 0, unchanged: 0, errors: 0, newCategories: undefined });
    assert.deepEqual(preview.data.summary.newCategories, [CAT]);
    assert.match(preview.data.rows[0].warnings.join(' '), /start as Draft/);

    const r = await admin.req('POST', '/admin/product-bulk/import', csvForm(CSV, { dryRun: 'false', locationId, createCategories: 'true' }));
    assert.equal(r.status, 200, JSON.stringify(r.data));
    const sofa = await prisma.product.findFirstOrThrow({ where: { name: `Bulk Test Sofa ${RUN}` }, include: { variants: { include: { inventory: true }, orderBy: { sku: 'asc' } }, category: true } });
    assert.equal(sofa.status, 'DRAFT');
    assert.equal(sofa.category.name, CAT);
    assert.equal(sofa.variants.length, 2);
    assert.deepEqual(sofa.variants.map((v) => [v.sku, v.title, v.price, v.mrp, v.isDefault]), [[`${P}-A1`, 'Grey', 4500000, 5000000, true], [`${P}-A2`, 'Blue', 4700000, 5000000, false]]);
    assert.equal(sofa.variants[0].inventory.find((i) => i.locationId === locationId)?.onHand, 4);
    assert.equal(sofa.variants[0].lengthCm, 210);
    assert.equal(sofa.minPrice, 4500000);
    assert.equal(await prisma.stockMovement.count({ where: { variantId: sofa.variants[0].id, reason: 'Product CSV import' } }), 1, 'stock change is in the history');
  });

  it('updates existing SKUs, only the cells that are filled in, and will not publish a product without images', async () => {
    const csv = `sku,price,status,stock,description\n${P}-A2,48000,Live,5,\n${P}-B1,,,,\n`;
    const r = await admin.req('POST', '/admin/product-bulk/import', csvForm(csv, { dryRun: 'false', locationId }));
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.summary.updated, 1); assert.equal(r.data.summary.unchanged, 1);
    assert.match(r.data.rows[0].warnings.join(' '), /Not set live: .*image/);
    const v = await prisma.variant.findUniqueOrThrow({ where: { sku: `${P}-A2` }, include: { product: true, inventory: true } });
    assert.equal(v.price, 4800000); assert.equal(v.title, 'Blue', 'empty cells change nothing');
    assert.equal(v.product.status, 'DRAFT');
    assert.equal(v.inventory[0].onHand, 5);
  });
});

describe('product bulk: export', () => {
  it('downloads one row per SKU with rupee prices, matching the list filter', async () => {
    const r = await admin.req<string>('GET', `/admin/product-bulk/export.csv?q=${encodeURIComponent(`Bulk Test Sofa ${RUN}`)}`);
    assert.equal(r.status, 200); assert.match(r.headers.get('content-disposition') ?? '', /attachment; filename="products-/);
    const lines = r.data.replace(/^﻿/, '').trim().split('\r\n');
    assert.equal(lines.length, 3, 'header + 2 variants');
    assert.match(lines[0], /^sku,product_name,variant_title,category,status,price,mrp,stock/);
    assert.ok(lines.some((l) => l.startsWith(`${P}-A1,Bulk Test Sofa ${RUN},Grey,${CAT},Draft,45000,50000,4,`)));
  });
});

describe('product bulk: actions', () => {
  it('will not set live a product that is not ready, and says why', async () => {
    const r = await admin.req('POST', '/admin/product-bulk/actions', { ids: await ids(), action: { type: 'status', status: 'ACTIVE' } });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.changed, 0); assert.equal(r.data.skipped.length, 2);
    assert.match(r.data.skipped[0].reason, /image/);
  });

  it('archives by filter', async () => {
    const r = await admin.req('POST', '/admin/product-bulk/actions', { filter: { q: P }, action: { type: 'status', status: 'ARCHIVED' } });
    assert.equal(r.data.matched, 2); assert.equal(r.data.changed, 2);
    assert.equal(await prisma.product.count({ where: { id: { in: await ids() }, status: 'ARCHIVED' } }), 2);
  });

  it('changes prices by percent, rounds to whole rupees, and skips products that would pass the MRP', async () => {
    const r = await admin.req('POST', '/admin/product-bulk/actions', { ids: await ids(), action: { type: 'price', mode: 'percent', value: 5 } });
    assert.equal(r.data.changed, 1, JSON.stringify(r.data));
    assert.match(r.data.skipped[0].reason, /above the MRP/);
    assert.equal((await prisma.variant.findUniqueOrThrow({ where: { sku: `${P}-B1` } })).price, 1049900, '9999 + 5% = 10498.95 → 10499');
    assert.equal((await prisma.variant.findUniqueOrThrow({ where: { sku: `${P}-A1` } })).price, 4500000, 'the skipped product is untouched');
    const cut = await admin.req('POST', '/admin/product-bulk/actions', { ids: await ids(), action: { type: 'price', mode: 'amount', value: -500 } });
    assert.equal(cut.data.changed, 2);
    const sofa = await prisma.product.findFirstOrThrow({ where: { name: `Bulk Test Sofa ${RUN}` } });
    assert.equal(sofa.minPrice, 4450000, 'lowest price kept up to date');
  });

  it('moves products to another category', async () => {
    const other = await prisma.category.create({ data: { name: `${CAT} B`, slug: `test-bulk-${RUN.toLowerCase()}-b` } });
    const r = await admin.req('POST', '/admin/product-bulk/actions', { ids: await ids(), action: { type: 'category', categoryId: other.id } });
    assert.equal(r.data.changed, 2);
    assert.equal(await prisma.product.count({ where: { id: { in: await ids() }, categoryId: other.id } }), 2);
  });

  it('deletes only products that are not live and have no orders', async () => {
    const [first] = await ids();
    await prisma.product.update({ where: { id: first }, data: { status: 'ACTIVE' } });
    const r = await admin.req('POST', '/admin/product-bulk/actions', { ids: await ids(), action: { type: 'delete' } });
    assert.equal(r.data.changed, 1); assert.equal(r.data.skipped.length, 1);
    assert.match(r.data.skipped[0].reason, /Live products are not deleted/);
    assert.deepEqual(await ids(), [first]);
  });

  it('checks its input', async () => {
    assert.equal((await admin.req('POST', '/admin/product-bulk/actions', { action: { type: 'delete' } })).status, 422);
    assert.equal((await admin.req('POST', '/admin/product-bulk/actions', { ids: await ids(), action: { type: 'price', mode: 'percent', value: 0 } })).status, 422);
  });
});
