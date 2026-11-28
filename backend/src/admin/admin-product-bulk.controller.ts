import { Body, Controller, Get, HttpCode, Post, Query, Req, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Prisma, ProductStatus } from '@prisma/client';
import type { Response } from 'express';
import { z } from 'zod';
import { Perm, StaffGuard } from '../auth/guards';
import { AuditService } from '../common/audit.service';
import { badRequest, notFound } from '../common/errors';
import { RateLimit, RateLimitGuard } from '../common/rate-limit';
import { AppRequest, clientIp } from '../common/request';
import { id, zv } from '../common/zod';
import { RevalidateService } from '../content/revalidate.service';
import { InventoryService } from '../inventory/inventory.service';
import type { UploadFile } from '../media/media.service';
import { PrismaService } from '../prisma/prisma.service';
import { paiseToRupees, PRODUCT_COLUMNS, type ProductRowValues, readProductCsv, toCsv } from './product-csv';
import { publishProblems } from './publishable';
import { uniqueSlug } from './slug';

const MAX_BULK = 5000;
const filterSchema = z.object({
  q: z.string().max(100).optional(),
  status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).optional(),
  categoryId: id.optional(),
});
type Filter = z.infer<typeof filterSchema>;

const actionSchema = z.object({
  // Either the ticked products, or every product matching the list's current filter.
  ids: z.array(id).min(1).max(MAX_BULK).optional(),
  filter: filterSchema.optional(),
  action: z.discriminatedUnion('type', [
    z.object({ type: z.literal('status'), status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']) }),
    z.object({ type: z.literal('category'), categoryId: id }),
    z.object({ type: z.literal('price'), mode: z.enum(['percent', 'amount']), value: z.number().min(-1_000_000).max(1_000_000).refine((n) => n !== 0, 'Enter a change other than zero.') }),
    z.object({ type: z.literal('delete') }),
  ]),
}).refine((b) => Boolean(b.ids) !== Boolean(b.filter), { message: 'Send either ids or filter.', path: ['ids'] });
type ActionBody = z.infer<typeof actionSchema>;

// Multipart form fields arrive as text.
const flag = (fallback: boolean) => z.string().optional().transform((v) => (v === undefined || v === '' ? fallback : v === 'true' || v === 'on' || v === '1'));
const importSchema = z.object({
  dryRun: flag(true),
  locationId: z.union([id, z.literal('')]).optional().transform((v) => v || undefined),
  createCategories: flag(false),
});
type ImportBody = z.infer<typeof importSchema>;

type Skipped = { id: string; name: string; reason: string };

function whereFor(f: Filter): Prisma.ProductWhereInput {
  return {
    ...(f.status ? { status: f.status } : {}),
    ...(f.categoryId ? { categoryId: f.categoryId } : {}),
    ...(f.q ? { OR: [{ name: { contains: f.q, mode: 'insensitive' } }, { variants: { some: { sku: { contains: f.q, mode: 'insensitive' } } } }] } : {}),
  };
}

/** Whole rupees, so bulk price changes never leave odd paise. */
const roundRupee = (paise: number) => Math.round(paise / 100) * 100;

@Controller('admin/product-bulk')
@UseGuards(StaffGuard, RateLimitGuard)
@RateLimit('admin', 'staff')
export class AdminProductBulkController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly revalidate: RevalidateService,
    private readonly inventory: InventoryService,
  ) {}

  // ── Bulk actions on the product list ──

  @Post('actions')
  @HttpCode(200)
  @Perm('catalog.write')
  async act(@Req() req: AppRequest, @Body(zv(actionSchema)) body: ActionBody) {
    const where: Prisma.ProductWhereInput = body.ids ? { id: { in: body.ids } } : whereFor(body.filter!);
    const total = await this.prisma.product.count({ where });
    if (total > MAX_BULK) throw badRequest('TOO_MANY', `That is ${total} products. Bulk changes work on up to ${MAX_BULK} at a time; narrow the list first.`);
    const products = await this.prisma.product.findMany({
      where,
      select: {
        id: true, name: true, slug: true, status: true, description: true, publishedAt: true,
        variants: { select: { id: true, price: true, mrp: true, active: true } },
        media: { select: { mediaId: true, role: true } },
        _count: { select: { reviews: true } },
      },
    });
    const done: string[] = [];
    const skipped: Skipped[] = [];
    const a = body.action;

    if (a.type === 'status') {
      for (const p of products) {
        if (p.status === a.status) { done.push(p.id); continue; }
        if (a.status === 'ACTIVE') {
          const problems = await publishProblems(this.prisma, p);
          if (problems.length) { skipped.push({ id: p.id, name: p.name, reason: problems.join(' ') }); continue; }
        }
        await this.prisma.product.update({ where: { id: p.id }, data: { status: a.status, publishedAt: a.status === 'ACTIVE' && !p.publishedAt ? new Date() : undefined } });
        done.push(p.id);
      }
    }

    if (a.type === 'category') {
      if (!(await this.prisma.category.findUnique({ where: { id: a.categoryId } }))) throw notFound('Category');
      await this.prisma.product.updateMany({ where: { id: { in: products.map((p) => p.id) } }, data: { categoryId: a.categoryId } });
      done.push(...products.map((p) => p.id));
    }

    if (a.type === 'price') {
      const next = (price: number) => roundRupee(a.mode === 'percent' ? price * (1 + a.value / 100) : price + Math.round(a.value * 100));
      for (const p of products) {
        const changes = p.variants.map((v) => ({ v, price: next(v.price) }));
        const bad = changes.find(({ v, price }) => price < 100 || (v.mrp != null && price > v.mrp));
        if (bad) {
          skipped.push({ id: p.id, name: p.name, reason: bad.price < 100 ? 'The new price would be below ₹1.' : `The new price ₹${paiseToRupees(bad.price)} would be above the MRP ₹${paiseToRupees(bad.v.mrp)}.` });
          continue;
        }
        await this.prisma.$transaction(async (tx) => {
          for (const c of changes) await tx.variant.update({ where: { id: c.v.id }, data: { price: c.price } });
          const active = changes.filter((c) => c.v.active).map((c) => c.price);
          await tx.product.update({ where: { id: p.id }, data: { minPrice: active.length ? Math.min(...active) : 0 } });
        });
        done.push(p.id);
      }
    }

    if (a.type === 'delete') {
      for (const p of products) {
        if (p.status === 'ACTIVE') { skipped.push({ id: p.id, name: p.name, reason: 'Live products are not deleted. Set it to Draft or Archived first.' }); continue; }
        const orders = await this.prisma.orderItem.count({ where: { productId: p.id } });
        if (orders || p._count.reviews) { skipped.push({ id: p.id, name: p.name, reason: 'It has orders or reviews, so it is kept for your records. Archive it instead.' }); continue; }
        try {
          await this.prisma.product.delete({ where: { id: p.id } });
          done.push(p.id);
        } catch {
          skipped.push({ id: p.id, name: p.name, reason: 'Something still uses this product, so it was not deleted.' });
        }
      }
    }

    await this.audit.log({
      staff: req.staff, action: `product.bulk.${a.type}`, entityType: 'Product', entityId: 'bulk',
      after: { action: a, matched: products.length, changed: done.length, skipped: skipped.length, ids: done.slice(0, 1000) }, ip: clientIp(req),
    });
    const slugs = products.filter((p) => done.includes(p.id)).map((p) => `product:${p.slug}`);
    if (done.length) this.revalidate.tags(['products', 'home', 'nav', 'categories', 'collections', ...slugs]);
    return { matched: products.length, changed: done.length, skipped };
  }

  // ── Export ──

  @Get('export.csv')
  @Perm('catalog.read')
  async export(@Res() res: Response, @Query(zv(filterSchema)) f: Filter) {
    const products = await this.prisma.product.findMany({
      where: whereFor(f),
      orderBy: { name: 'asc' },
      include: { category: { select: { name: true } }, variants: { orderBy: { createdAt: 'asc' }, include: { inventory: { select: { onHand: true } } } } },
    });
    const status = { ACTIVE: 'Live', DRAFT: 'Draft', ARCHIVED: 'Archived' } as const;
    const rows: unknown[][] = [[...PRODUCT_COLUMNS]];
    for (const p of products) {
      for (const v of p.variants) {
        rows.push([
          v.sku, p.name, v.title, p.category.name, status[p.status], paiseToRupees(v.price), paiseToRupees(v.mrp),
          v.inventory.reduce((s, i) => s + i.onHand, 0), p.brand, p.tagline, p.description, p.materials,
          v.lengthCm, v.widthCm, v.heightCm, v.weightKg, v.leadTimeDays, p.hsnCode, p.gstRate, p.warrantyMonths, v.active ? 'yes' : 'no',
        ]);
      }
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="products-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.send('﻿' + toCsv(rows));
  }

  // ── Import (preview first, then apply) ──

  @Post('import')
  @HttpCode(200)
  @Perm('catalog.write')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 8 * 1024 * 1024, files: 1 } }))
  async import(@Req() req: AppRequest, @UploadedFile() file: UploadFile | undefined, @Body(zv(importSchema)) body: ImportBody) {
    if (!file?.buffer.length) throw badRequest('FILE_REQUIRED', 'Choose a CSV file.');
    const { rows, error, columns } = readProductCsv(file.buffer.toString('utf8'));
    if (error) throw badRequest('CSV_INVALID', error);
    if (!rows.length) throw badRequest('CSV_INVALID', 'There are no product rows under the column names.');

    // Stock goes to one location: the one chosen, or the only active one.
    let locationId = body.locationId;
    if (columns.includes('stock') && rows.some((r) => r.values.stock !== undefined)) {
      if (locationId) {
        if (!(await this.prisma.location.findUnique({ where: { id: locationId } }))) throw notFound('Location');
      } else {
        const active = await this.prisma.location.findMany({ where: { isActive: true }, select: { id: true } });
        if (active.length !== 1) throw badRequest('LOCATION_REQUIRED', 'The file has a stock column. Choose which location the stock is at.');
        locationId = active[0].id;
      }
    }

    // What exists already
    const skus = rows.map((r) => r.values.sku).filter(Boolean);
    const existing = new Map<string, Prisma.VariantGetPayload<{ include: { product: { include: { media: { select: { mediaId: true; role: true } }; variants: { select: { id: true; active: true; price: true } } } }; inventory: true } }>>();
    for (let i = 0; i < skus.length; i += 1000) {
      const found = await this.prisma.variant.findMany({
        where: { sku: { in: skus.slice(i, i + 1000) } },
        include: { product: { include: { media: { select: { mediaId: true, role: true } }, variants: { select: { id: true, active: true, price: true } } } }, inventory: true },
      });
      for (const v of found) existing.set(v.sku, v);
    }
    const categories = await this.prisma.category.findMany({ select: { id: true, name: true } });
    const categoryByName = new Map(categories.map((c) => [c.name.trim().toLowerCase(), c.id]));
    const newCategories = new Map<string, string>(); // lower name → name as written
    const namesNeeded = [...new Set(rows.filter((r) => !existing.has(r.values.sku)).map((r) => r.values.productName?.trim().toLowerCase()).filter(Boolean) as string[])];
    const sameName = namesNeeded.length
      ? await this.prisma.product.findMany({ where: { OR: namesNeeded.map((n) => ({ name: { equals: n, mode: 'insensitive' as const } })) }, select: { id: true, name: true } })
      : [];

    type Planned = { rowNumber: number; sku: string; action: 'create' | 'add-variant' | 'update' | 'unchanged' | 'error'; product: string; changes: string[]; errors: string[]; warnings: string[]; values: ProductRowValues; productId?: string; groupKey?: string };
    const plan: Planned[] = rows.map((r) => {
      const v = r.values;
      const out: Planned = { rowNumber: r.rowNumber, sku: v.sku, action: 'error', product: v.productName ?? '', changes: [], errors: [...r.errors], warnings: [], values: v };
      let categoryId: string | undefined;
      if (v.category) {
        categoryId = categoryByName.get(v.category.toLowerCase());
        if (!categoryId) {
          if (body.createCategories) newCategories.set(v.category.toLowerCase(), v.category);
          else out.errors.push(`Category "${v.category}" does not exist. Create it first, or tick "Create missing categories".`);
        }
      }
      const cur = existing.get(v.sku);
      if (cur) {
        out.product = cur.product.name;
        out.productId = cur.productId;
        const p = cur.product;
        const diff = (label: string, next: unknown, now: unknown) => { if (next !== undefined && next !== now) out.changes.push(label); };
        diff('name', v.productName, p.name);
        if (v.category && categoryId !== p.categoryId) out.changes.push('category');
        diff('status', v.status, p.status);
        diff('brand', v.brand, p.brand);
        diff('tagline', v.tagline, p.tagline);
        diff('description', v.description, p.description);
        diff('materials', v.materials, p.materials);
        diff('HSN', v.hsnCode, p.hsnCode);
        diff('GST', v.gstRate, p.gstRate);
        diff('warranty', v.warrantyMonths, p.warrantyMonths);
        diff('variant title', v.variantTitle, cur.title);
        diff('price', v.price, cur.price);
        diff('MRP', v.mrp, cur.mrp);
        diff('length', v.lengthCm, cur.lengthCm);
        diff('width', v.widthCm, cur.widthCm);
        diff('height', v.heightCm, cur.heightCm);
        diff('weight', v.weightKg, cur.weightKg);
        diff('lead time', v.leadTimeDays, cur.leadTimeDays);
        diff('on sale', v.active, cur.active);
        if (v.stock !== undefined) {
          const here = cur.inventory.find((i) => i.locationId === locationId);
          if ((here?.onHand ?? 0) !== v.stock) out.changes.push('stock');
          if (here && v.stock < here.reserved) out.errors.push(`Stock ${v.stock} is below the ${here.reserved} held for open orders.`);
        }
        const price = v.price ?? cur.price;
        const mrp = v.mrp !== undefined ? v.mrp : cur.mrp;
        if (mrp != null && price > mrp) out.errors.push('Price would be above MRP.');
        if (!out.errors.length) out.action = out.changes.length ? 'update' : 'unchanged';
        return out;
      }
      // A SKU we do not have yet
      if (!v.productName) out.errors.push('New SKU: product_name is required.');
      if (!v.category) out.errors.push('New SKU: category is required.');
      if (v.price === undefined) out.errors.push('New SKU: price is required.');
      const matches = v.productName ? sameName.filter((p) => p.name.trim().toLowerCase() === v.productName!.trim().toLowerCase()) : [];
      if (matches.length > 1) out.errors.push(`More than one product is called "${v.productName}". Use a different name, or add this SKU in the product editor.`);
      if (out.errors.length) return out;
      if (matches.length === 1) {
        out.action = 'add-variant';
        out.productId = matches[0].id;
        out.changes.push(`new variant on "${matches[0].name}"`);
      } else {
        out.action = 'create';
        out.groupKey = v.productName!.trim().toLowerCase();
        out.changes.push('new product (starts as Draft)');
      }
      if (v.status === 'ACTIVE') out.warnings.push('New products start as Draft. Add images, then publish.');
      return out;
    });

    // Going live needs a description, an image and alt text, checked after this file's changes.
    for (const row of plan.filter((p) => p.action === 'update' && p.values.status === 'ACTIVE')) {
      const cur = existing.get(row.sku)!;
      if (cur.product.status === 'ACTIVE') continue;
      const problems = await publishProblems(this.prisma, { description: row.values.description ?? cur.product.description, variants: cur.product.variants, media: cur.product.media });
      if (problems.length) {
        row.warnings.push(`Not set live: ${problems.join(' ')}`);
        row.changes = row.changes.filter((c) => c !== 'status');
        if (!row.changes.length) row.action = 'unchanged';
      }
    }

    const count = (a: Planned['action']) => plan.filter((p) => p.action === a).length;
    const summary = {
      rows: plan.length,
      newProducts: new Set(plan.filter((p) => p.action === 'create').map((p) => p.groupKey)).size,
      newVariants: count('create') + count('add-variant'),
      updated: count('update'),
      unchanged: count('unchanged'),
      errors: count('error'),
      newCategories: [...newCategories.values()],
    };
    const report = plan.map(({ values, productId, groupKey, ...r }) => (void values, void productId, void groupKey, r));
    if (body.dryRun) return { dryRun: true, summary, rows: report.filter((r) => r.action !== 'unchanged').slice(0, 1000) };
    if (summary.errors) throw badRequest('IMPORT_HAS_ERRORS', `Fix the ${summary.errors} row${summary.errors === 1 ? '' : 's'} with errors first. Nothing was saved.`);

    // ── Apply ──
    const staffId = req.staff!.id;
    const touched = new Set<string>();
    await this.prisma.$transaction(async (tx) => {
      for (const [lower, name] of newCategories) {
        const slug = await uniqueSlug(name, async (s) => Boolean(await tx.category.findUnique({ where: { slug: s } })));
        categoryByName.set(lower, (await tx.category.create({ data: { name, slug } })).id);
      }
    });
    const cat = (name?: string) => (name ? categoryByName.get(name.toLowerCase()) : undefined);
    const variantData = (v: ProductRowValues) => ({
      ...(v.variantTitle !== undefined ? { title: v.variantTitle } : {}),
      ...(v.price !== undefined ? { price: v.price } : {}),
      ...(v.mrp !== undefined ? { mrp: v.mrp } : {}),
      ...(v.lengthCm !== undefined ? { lengthCm: v.lengthCm } : {}),
      ...(v.widthCm !== undefined ? { widthCm: v.widthCm } : {}),
      ...(v.heightCm !== undefined ? { heightCm: v.heightCm } : {}),
      ...(v.weightKg !== undefined ? { weightKg: v.weightKg } : {}),
      ...(v.leadTimeDays !== undefined ? { leadTimeDays: v.leadTimeDays } : {}),
      ...(v.active !== undefined ? { active: v.active } : {}),
    });
    const productData = (v: ProductRowValues, allowStatus: boolean) => ({
      ...(v.productName !== undefined ? { name: v.productName } : {}),
      ...(v.category !== undefined ? { categoryId: cat(v.category) } : {}),
      ...(allowStatus && v.status !== undefined ? { status: v.status as ProductStatus } : {}),
      ...(v.brand !== undefined ? { brand: v.brand } : {}),
      ...(v.tagline !== undefined ? { tagline: v.tagline } : {}),
      ...(v.description !== undefined ? { description: v.description } : {}),
      ...(v.materials !== undefined ? { materials: v.materials } : {}),
      ...(v.hsnCode !== undefined ? { hsnCode: v.hsnCode } : {}),
      ...(v.gstRate !== undefined ? { gstRate: v.gstRate } : {}),
      ...(v.warrantyMonths !== undefined ? { warrantyMonths: v.warrantyMonths } : {}),
    });
    const setStock = async (tx: Prisma.TransactionClient, variantId: string, target: number | undefined, onHand: number) => {
      if (target === undefined || !locationId || target === onHand) return;
      await this.inventory.move(tx, { variantId, locationId, quantity: target - onHand, type: 'ADJUSTMENT', reason: 'Product CSV import', actorId: staffId });
    };

    // New products: rows with the same product_name become variants of one product.
    const groups = new Map<string, Planned[]>();
    for (const r of plan.filter((p) => p.action === 'create')) groups.set(r.groupKey!, [...(groups.get(r.groupKey!) ?? []), r]);
    for (const group of groups.values()) {
      const first = group[0].values;
      await this.prisma.$transaction(async (tx) => {
        const slug = await uniqueSlug(first.productName!, async (s) => Boolean(await tx.product.findUnique({ where: { slug: s } })));
        const fields = Object.assign({}, ...group.map((g) => productData(g.values, false)).reverse()); // first row wins
        const product = await tx.product.create({
          data: { ...fields, name: first.productName!, slug, categoryId: cat(first.category)!, description: fields.description ?? '', status: 'DRAFT' },
        });
        for (const [i, g] of group.entries()) {
          const variant = await tx.variant.create({ data: { title: 'Standard', ...variantData(g.values), price: g.values.price!, sku: g.sku, productId: product.id, isDefault: i === 0 } });
          await setStock(tx, variant.id, g.values.stock, 0);
        }
        touched.add(product.id);
      });
    }

    for (const r of plan.filter((p) => p.action === 'add-variant' || p.action === 'update')) {
      await this.prisma.$transaction(async (tx) => {
        if (r.action === 'add-variant') {
          const variant = await tx.variant.create({ data: { title: r.values.variantTitle ?? r.sku, ...variantData(r.values), price: r.values.price!, sku: r.sku, productId: r.productId! } });
          await setStock(tx, variant.id, r.values.stock, 0);
        } else {
          const cur = existing.get(r.sku)!;
          const allowStatus = r.changes.includes('status');
          const pd = productData(r.values, allowStatus);
          if (Object.keys(pd).length) {
            await tx.product.update({ where: { id: cur.productId }, data: { ...pd, ...(allowStatus && r.values.status === 'ACTIVE' && !cur.product.publishedAt ? { publishedAt: new Date() } : {}) } });
          }
          const vd = variantData(r.values);
          if (Object.keys(vd).length) await tx.variant.update({ where: { id: cur.id }, data: vd });
          await setStock(tx, cur.id, r.values.stock, cur.inventory.find((i) => i.locationId === locationId)?.onHand ?? 0);
        }
        touched.add(r.productId!);
      });
    }

    // Lowest active price, used for sorting and "From ₹…"
    const slugs: string[] = [];
    for (const productId of touched) {
      const p = await this.prisma.product.findUnique({ where: { id: productId }, select: { slug: true, variants: { where: { active: true }, select: { price: true } } } });
      if (!p) continue;
      slugs.push(`product:${p.slug}`);
      await this.prisma.product.update({ where: { id: productId }, data: { minPrice: p.variants.length ? Math.min(...p.variants.map((v) => v.price)) : 0 } });
    }
    await this.audit.log({ staff: req.staff, action: 'product.import', entityType: 'Product', entityId: 'bulk', after: summary, ip: clientIp(req) });
    if (touched.size) this.revalidate.tags(['products', 'home', 'nav', 'categories', ...slugs]);
    return { dryRun: false, summary, rows: report.filter((r) => r.action !== 'unchanged').slice(0, 1000) };
  }
}
