// Storefront smoke test: the pages and actions the redesign must not break.
// Usage: node scripts/smoke.mjs            (storefront and API must be running; BASE_URL to override)
// Checks each page loads without errors at desktop and phone width, then search, product page and add to cart.
import { chromium } from 'playwright';

const base = process.env.BASE_URL ?? 'http://localhost:3000';
const failures = [];
const ok = (msg) => console.log(`  ok  ${msg}`);
const fail = (msg) => { failures.push(msg); console.log(`  FAIL ${msg}`); };

const browser = await chromium.launch();
for (const [label, viewport] of [['desktop', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
  console.log(`\n${label}`);
  const ctx = await browser.newContext({ viewport, reducedMotion: label === 'phone' ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/favicon|Failed to load resource.*404/.test(m.text()) && errors.push(m.text()));

  const visit = async (path, check) => {
    errors.length = 0;
    const res = await page.goto(base + path, { waitUntil: 'domcontentloaded', timeout: 90_000 });
    await page.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => {});
    if (!res || res.status() >= 400) return fail(`${path} returned ${res?.status()}`);
    if (check && !(await check())) return fail(`${path} is missing expected content`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (overflow > 1) return fail(`${path} scrolls sideways by ${overflow}px`);
    if (errors.length) return fail(`${path} console errors: ${errors.slice(0, 3).join(' | ')}`);
    ok(path);
  };

  await visit('/', async () => (await page.locator('h1').count()) === 1);
  await visit('/shop', async () => (await page.locator('a[href^="/products/"]').count()) > 0);
  const productHref = await page.locator('a[href^="/products/"]').first().getAttribute('href');
  await visit('/shop?minPrice=8000000', async () => (await page.locator('a[href^="/products/"]').count()) > 0); // "Above ₹80,000"
  await visit('/search?q=bed');
  await visit('/wishlist');
  await visit('/cart');
  if (!productHref) { fail('no product link on /shop'); continue; }
  await visit(productHref, async () => (await page.locator('h1').count()) === 1 && (await page.locator('script[type="application/ld+json"]').count()) > 0);

  // Add to cart from the product page and see the cart count go up.
  const add = page.getByRole('button', { name: /add to cart/i }).first();
  if (await add.count()) {
    await add.click();
    const counted = await page.getByRole('button', { name: /cart, [1-9]/i }).first().waitFor({ timeout: 10_000 }).then(() => true).catch(() => false);
    counted ? ok('add to cart updates the cart count') : fail('add to cart did not update the cart count');
  } else fail(`no "Add to cart" button on ${productHref}`);
  await ctx.close();
}
await browser.close();
console.log(failures.length ? `\n${failures.length} check(s) failed.` : '\nAll checks passed.');
process.exitCode = failures.length ? 1 : 0;
