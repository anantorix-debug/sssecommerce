/**
 * Prepares a scraped-style product folder for the live shop:
 *   <data>/<Category>/<Product folder>/product.json + images/01.jpg, 02.png, ...
 *   (without product.json, name/brand/price come from the folder name; see fromFolderName)
 *
 *   npx tsx scripts/build-image-zips.ts --data "D:\data collections\my data" --out "D:\data collections\upload"
 *
 * Writes to --out:
 *   products.json        rows for scripts/import-draft-products.ts (creates SKUs "IMP-<sku>")
 *   images-001.zip ...   images named IMP-<sku>__<n>.<ext>, for POST /admin/media-imports/zip
 *                        (at most 500 images and ~180 MB per ZIP, the endpoint's limits)
 *   skipped.txt          images left out and why
 */
import AdmZip from 'adm-zip';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : undefined;
};
const data = arg('--data');
const out = arg('--out');
// Only folders whose name has no price (cut short). They get a Rs 1 placeholder (the database requires price > 0);
// finish-catalogue.ts leaves anything under Rs 100 without a description, so they cannot be published until edited.
const unpricedOnly = process.argv.includes('--unpriced-only');
const UNPRICED = 1;
if (!data || !out) throw new Error('Pass --data <folder> --out <folder>.');

const EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);
const MAX_FILES = 500;
const MAX_BYTES = 180 * 1024 * 1024;
const MAX_IMAGE = 25 * 1024 * 1024;

interface Img { path: string; name: string; size: number }
const rows: unknown[] = [];
const images: Img[] = [];
const skipped: string[] = [];

/**
 * Folders without product.json: "<Name> - <Brand> - Rs<price>" (brand optional), inside <Category>.
 * The SKU is a hash of the category and folder name, so re-running gives the same SKUs.
 * Names cut short before the price have no price; the import skips those.
 */
function fromFolderName(full: string, folder: string) {
  const l1 = basename(dirname(full));
  const m = folder.match(/^(.*?)\s*-\s*Rs\.?\s*(\d+)\s*$/i);
  return {
    name: m ? m[1].replace(/\s+/g, ' ').trim() : cleanCutName(folder),
    sku: createHash('sha1').update(`${l1}/${folder}`).digest('hex').slice(0, 10).toUpperCase(),
    price: m ? Number(m[2]) : unpricedOnly ? UNPRICED : null,
    unpriced: !m,
    category_l1: l1,
    category_l2: l1,
  };
}

/**
 * Folder names without a price were cut at ~90 characters. Drop the cut-off tail so the draft reads cleanly:
 * "… - Woodenmood - R" -> "… - Woodenmood", "… (Honey Oak Finish) - Vi" -> "… (Honey Oak Finish)", "… Mattress (78X7" -> "… Mattress".
 */
function cleanCutName(folder: string) {
  let s = folder.replace(/\s+/g, ' ').trim();
  for (let i = 0; i < 2; i++) {
    s = s.replace(/\s*-\s*(R|Rs\.?)?\s*$/i, '');            // "- R", "- Rs", trailing "-"
    if (/ - [^-]{1,12}$/.test(s)) s = s.replace(/ - [^-]{1,12}$/, ''); // a brand cut short
    s = s.replace(/\s*\([^)]*$/, '');                        // an unclosed bracket
  }
  return s.trim();
}

function walk(dir: string) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (!e.isDirectory()) continue;
    let json: string | null = null;
    try { json = readFileSync(join(full, 'product.json'), 'utf8'); } catch { /* not a product folder */ }
    const hasImages = existsSync(join(full, 'images'));
    if (!json && !hasImages) { walk(full); continue; }
    const p = json ? JSON.parse(json) : fromFolderName(full, e.name);
    if (unpricedOnly && (json || !p.unpriced)) continue;
    if (!p.sku || !p.name || !p.price) { skipped.push(`${full}: missing sku, name or price`); continue; }
    const sku = String(p.sku).trim();
    rows.push({ name: p.name, sku, price: p.price, mrp: p.mrp ?? null, availability: p.availability, l1: p.category_l1, l2: p.category_l2 });
    let files: string[] = [];
    try { files = readdirSync(join(full, 'images')).sort(); } catch { /* no images */ }
    let n = 0;
    for (const f of files) {
      const ext = extname(f).toLowerCase();
      const path = join(full, 'images', f);
      if (!EXT.has(ext)) { skipped.push(`${path}: not JPG/PNG/WebP/AVIF`); continue; }
      const size = statSync(path).size;
      if (size > MAX_IMAGE) { skipped.push(`${path}: larger than 25 MB`); continue; }
      n++;
      images.push({ path, name: `IMP-${sku}__${n}${ext === '.jpeg' ? '.jpg' : ext}`, size });
    }
  }
}

walk(data);
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'products.json'), JSON.stringify(rows, null, 1));

let batch = 0;
for (let i = 0; i < images.length; ) {
  const zip = new AdmZip();
  let count = 0, bytes = 0;
  while (i < images.length && count < MAX_FILES && bytes + images[i].size <= MAX_BYTES) {
    zip.addFile(images[i].name, readFileSync(images[i].path));
    zip.getEntry(images[i].name)!.header.method = 0; // store: photos are already compressed
    bytes += images[i].size;
    count++;
    i++;
  }
  batch++;
  zip.writeZip(join(out, `images-${String(batch).padStart(3, '0')}.zip`));
  console.log(`images-${String(batch).padStart(3, '0')}.zip  ${count} images  ${(bytes / 1048576).toFixed(0)} MB`);
}
writeFileSync(join(out, 'skipped.txt'), skipped.join('\n'));
console.log(`${rows.length} products, ${images.length} images in ${batch} ZIPs, ${skipped.length} skipped (see skipped.txt).`);
