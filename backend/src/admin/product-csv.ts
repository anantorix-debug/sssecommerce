/**
 * Product CSV: the columns staff edit in Excel, reading each cell, and writing the export.
 * One row per variant (SKU). Prices are in rupees in the file and paise in the database.
 * No database code here, so it is easy to test.
 */
import { parseCsv } from '../media-imports/parse';

export const PRODUCT_COLUMNS = [
  'sku', 'product_name', 'variant_title', 'category', 'status', 'price', 'mrp', 'stock',
  'brand', 'tagline', 'description', 'materials',
  'length_cm', 'width_cm', 'height_cm', 'weight_kg', 'lead_time_days',
  'hsn_code', 'gst_rate', 'warranty_months', 'variant_active',
] as const;
export type ProductColumn = (typeof PRODUCT_COLUMNS)[number];

export const MAX_IMPORT_ROWS = 5000;

const ALIASES: Record<string, ProductColumn> = {
  sku: 'sku', variant_sku: 'sku',
  product_name: 'product_name', name: 'product_name', product: 'product_name', title: 'product_name',
  variant_title: 'variant_title', variant: 'variant_title', variant_name: 'variant_title',
  category: 'category', category_name: 'category',
  status: 'status',
  price: 'price', selling_price: 'price', sale_price: 'price',
  mrp: 'mrp', list_price: 'mrp',
  stock: 'stock', quantity: 'stock', qty: 'stock', on_hand: 'stock',
  brand: 'brand', tagline: 'tagline', description: 'description', materials: 'materials', material: 'materials',
  length_cm: 'length_cm', length: 'length_cm', width_cm: 'width_cm', width: 'width_cm', height_cm: 'height_cm', height: 'height_cm',
  weight_kg: 'weight_kg', weight: 'weight_kg',
  lead_time_days: 'lead_time_days', lead_time: 'lead_time_days', lead_days: 'lead_time_days',
  hsn_code: 'hsn_code', hsn: 'hsn_code',
  gst_rate: 'gst_rate', gst: 'gst_rate',
  warranty_months: 'warranty_months', warranty: 'warranty_months',
  variant_active: 'variant_active', active: 'variant_active', on_sale: 'variant_active',
};

/** Parsed values for one row. A missing key means "leave as it is" (or use the default for a new product). */
export interface ProductRowValues {
  sku: string;
  productName?: string;
  variantTitle?: string;
  category?: string;
  status?: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
  price?: number; // paise
  mrp?: number | null; // paise; null clears it
  stock?: number;
  brand?: string;
  tagline?: string | null;
  description?: string;
  materials?: string | null;
  lengthCm?: number | null;
  widthCm?: number | null;
  heightCm?: number | null;
  weightKg?: number | null;
  leadTimeDays?: number;
  hsnCode?: string;
  gstRate?: number;
  warrantyMonths?: number;
  active?: boolean;
}

export interface ProductRow {
  rowNumber: number; // spreadsheet line (the header is line 1)
  values: ProductRowValues;
  errors: string[];
}

export function headerKey(h: string): ProductColumn | undefined {
  return ALIASES[h.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')];
}

/** "₹12,999.50" → 1299950 paise. Returns undefined for text that is not a sensible amount. */
export function rupeesToPaise(text: string): number | undefined {
  const t = text.replace(/[₹\s,]/g, '').replace(/^rs\.?/i, '');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return undefined;
  const paise = Math.round(Number(t) * 100);
  return Number.isSafeInteger(paise) ? paise : undefined;
}

export function paiseToRupees(paise: number | null | undefined) {
  if (paise == null) return '';
  return paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
}

const STATUS: Record<string, 'DRAFT' | 'ACTIVE' | 'ARCHIVED'> = { draft: 'DRAFT', hidden: 'DRAFT', live: 'ACTIVE', active: 'ACTIVE', published: 'ACTIVE', archived: 'ARCHIVED', archive: 'ARCHIVED' };
const YES = ['yes', 'y', 'true', '1', 'on'];
const NO = ['no', 'n', 'false', '0', 'off'];

export function readProductCsv(text: string): { rows: ProductRow[]; error?: string; columns: ProductColumn[] } {
  const table = parseCsv(text);
  if (!table.length) return { rows: [], columns: [], error: 'The file is empty.' };
  const keys = table[0].map(headerKey);
  if (!keys.includes('sku')) return { rows: [], columns: [], error: 'The first line must be the column names, including "sku". Download the template to see them.' };
  const columns = [...new Set(keys.filter((k): k is ProductColumn => Boolean(k)))];
  if (table.length - 1 > MAX_IMPORT_ROWS) return { rows: [], columns, error: `Up to ${MAX_IMPORT_ROWS} rows per file. Split it into smaller files.` };

  const rows = table.slice(1).map((cells, i): ProductRow => {
    const get = (k: ProductColumn) => {
      const at = keys.indexOf(k);
      return at === -1 ? undefined : (cells[at] ?? '').trim();
    };
    const errors: string[] = [];
    const v: ProductRowValues = { sku: (get('sku') ?? '').toUpperCase() };
    if (!v.sku) errors.push('SKU is empty.');
    else if (!/^[A-Z0-9-]{2,60}$/.test(v.sku)) errors.push('SKU can only use letters, numbers and hyphens (2 to 60).');

    const text = (k: ProductColumn, max: number, label: string, min = 0) => {
      const s = get(k);
      if (!s) return undefined;
      if (s.length > max) errors.push(`${label} is longer than ${max} characters.`);
      else if (s.length < min) errors.push(`${label} needs at least ${min} characters.`);
      return s;
    };
    const int = (k: ProductColumn, min: number, max: number, label: string) => {
      const s = get(k);
      if (!s) return undefined;
      const n = Number(s.replace(/,/g, ''));
      if (!Number.isInteger(n) || n < min || n > max) {
        errors.push(`${label} must be a whole number from ${min} to ${max}.`);
        return undefined;
      }
      return n;
    };

    v.productName = text('product_name', 140, 'Product name', 2);
    v.variantTitle = text('variant_title', 120, 'Variant title');
    v.category = text('category', 80, 'Category', 2);
    v.brand = text('brand', 60, 'Brand');
    v.tagline = text('tagline', 200, 'Tagline');
    v.description = text('description', 10000, 'Description');
    v.materials = text('materials', 2000, 'Materials');

    const status = get('status');
    if (status) {
      v.status = STATUS[status.toLowerCase()];
      if (!v.status) errors.push('Status must be Live, Draft or Archived.');
    }
    const price = get('price');
    if (price) {
      v.price = rupeesToPaise(price);
      if (v.price === undefined) errors.push('Price must be an amount in rupees, like 12999 or 12999.50.');
      else if (v.price < 100) errors.push('Price must be at least ₹1.');
    }
    const mrp = get('mrp');
    if (mrp) {
      v.mrp = rupeesToPaise(mrp);
      if (v.mrp === undefined) errors.push('MRP must be an amount in rupees.');
    }
    if (v.price !== undefined && v.mrp != null && v.price > v.mrp) errors.push('Price cannot be above MRP.');
    v.stock = int('stock', 0, 100000, 'Stock');
    v.lengthCm = int('length_cm', 1, 1000, 'Length (cm)');
    v.widthCm = int('width_cm', 1, 1000, 'Width (cm)');
    v.heightCm = int('height_cm', 1, 1000, 'Height (cm)');
    const weight = get('weight_kg');
    if (weight) {
      const n = Number(weight);
      if (!Number.isFinite(n) || n < 0 || n > 2000) errors.push('Weight (kg) must be from 0 to 2000.');
      else v.weightKg = n;
    }
    v.leadTimeDays = int('lead_time_days', 0, 120, 'Lead time (days)');
    v.warrantyMonths = int('warranty_months', 0, 120, 'Warranty (months)');
    const hsn = get('hsn_code');
    if (hsn) {
      if (!/^\d{4,8}$/.test(hsn)) errors.push('HSN code must have 4 to 8 digits.');
      else v.hsnCode = hsn;
    }
    const gst = get('gst_rate');
    if (gst) {
      const n = Number(gst.replace('%', ''));
      if (![0, 5, 12, 18, 28].includes(n)) errors.push('GST rate must be 0, 5, 12, 18 or 28.');
      else v.gstRate = n;
    }
    const active = get('variant_active');
    if (active) {
      if (YES.includes(active.toLowerCase())) v.active = true;
      else if (NO.includes(active.toLowerCase())) v.active = false;
      else errors.push('variant_active must be yes or no.');
    }
    for (const k of Object.keys(v) as (keyof ProductRowValues)[]) if (v[k] === undefined) delete v[k];
    return { rowNumber: i + 2, values: v, errors };
  });

  // The same SKU twice in one file is almost always a mistake.
  const firstRow = new Map<string, number>();
  for (const r of rows) {
    if (!r.values.sku) continue;
    const seen = firstRow.get(r.values.sku);
    if (seen) r.errors.push(`SKU also on line ${seen}.`);
    else firstRow.set(r.values.sku, r.rowNumber);
  }
  return { rows, columns };
}

export function csvCell(value: unknown) {
  const s = value == null ? '' : String(value);
  return /[",\r\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: unknown[][]) {
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
