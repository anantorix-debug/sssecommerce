/** Answers from the website's own pages, for when the AI is off or busy. Edit a page in the admin and the answers follow. */

export interface SitePage { slug: string; type: string; title: string; blocks: unknown }
export interface SiteFacts {
  store: { name: string; phone: string; email: string; supportHours: string; address: string };
  payment: { online: boolean; cod: boolean };
  categories: { name: string; slug: string }[];
  pages: SitePage[];
}
export interface SiteAnswer {
  text: string;
  /** Sure enough to answer with before looking for products. */
  strong: boolean;
}

interface Passage { heading: string; title: string; text: string; link: string; page: string }

// Different words shoppers use for the same thing, in English, Tamil and Tamil in English letters.
const SAME: [RegExp, string][] = [
  [/^(shipping|ship|shipped|deliver\w*|arriv\w*|dispatch\w*|டெலிவரி\p{M}*)$/u, 'deliver'],
  [/^(refund\w*|money|பணம்)$/u, 'refund'],
  [/^(return\w*|exchang\w*|replac\w*|திருப்ப\S*|ரிட்டர்ன்)$/u, 'return'],
  [/^(assembl\w*|install\w*|fitting|fix)$/u, 'assemble'],
  [/^(warrant\w*|guarant\w*|வாரண்டி|உத்தரவாத\S*)$/u, 'warranty'],
  [/^(pay\w*|upi|card|cards|razorpay)$/u, 'pay'],
  [/^(gst\w*|tax\w*|invoice\w*|bill\w*)$/u, 'gst'],
  [/^(cancel\w*|ரத்து)$/u, 'cancel'],
  [/^(damag\w*|broke\w*|scratch\w*|defect\w*|crack\w*)$/u, 'damage'],
  [/^(charg\w*|cost\w*|fee|fees)$/u, 'charge'],
  [/^(custom\w*|bespoke|made-to-order)$/u, 'custom'],
  [/^(mak\w*|made|manufactur\w*|workshop|factory|craft\w*)$/u, 'make'],
  [/^(owner|founder|proprietor|boss)$/u, 'proprietor'],
  [/^(wood|woods|timber|மரம்)$/u, 'wood'],
  [/^(choos\w*|pick|select|best|better|difference|compare|vs)$/u, 'choose'],
  [/^(slot\w*|date|dates|schedule)$/u, 'slot'],
];
const SMALL = new Set(
  'a an the is are am was do does did can could will would shall should i we you u ur me my your our us it this that these those of for to in on at with from and or if any some all have has had there be been please pls sir madam hi hello hey tell know want need give get let about how what when where which who why much many long take takes possible ok so then also just really came come got your yours furniture furnitures sss ss shop store item items thing things product products piece pieces'.split(' '),
);

function tokens(text: string): string[] {
  return text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s-]/gu, ' ').split(/[\s-]+/).filter((w) => w && !SMALL.has(w)).map((w) => {
    const same = SAME.find(([re]) => re.test(w));
    return same ? same[1] : /^[a-z]{4,}s$/.test(w) && !w.endsWith('ss') ? w.slice(0, -1) : w;
  });
}

/** One passage per question on an FAQ page, and per heading on the others. */
export function passages(pages: SitePage[]): Passage[] {
  const out: Passage[] = [];
  for (const p of pages) {
    const link = p.type === 'POLICY' ? `/policies/${p.slug}` : p.type === 'GUIDE' ? `/guides/${p.slug}` : `/${p.slug}`;
    for (const b of (Array.isArray(p.blocks) ? p.blocks : []) as { data?: { body?: unknown; items?: unknown } }[]) {
      if (Array.isArray(b.data?.items)) {
        for (const i of b.data.items as { q?: unknown; a?: unknown }[]) if (typeof i.q === 'string' && typeof i.a === 'string') out.push({ heading: i.q, title: i.q, text: i.a, link, page: p.title });
      }
      if (typeof b.data?.body !== 'string') continue;
      const [intro, ...parts] = b.data.body.split(/^##+\s+/m);
      if (intro.trim()) out.push({ heading: '', title: p.title, text: intro.trim(), link, page: p.title });
      for (const part of parts) {
        const at = part.indexOf('\n');
        if (at > 0 && part.slice(at).trim()) out.push({ heading: part.slice(0, at).trim(), title: `${p.title}: ${part.slice(0, at).trim()}`, text: part.slice(at).trim(), link, page: p.title });
      }
    }
  }
  return out;
}

/** Cut at the end of a sentence or line, never in the middle of one. */
function short(text: string, max = 420) {
  const t = text.replace(/^In short:\s*/i, '').replace(/^(\d+)\.\s+/gm, '- ').replace(/^./, (c) => c.toUpperCase());
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const end = Math.max(cut.lastIndexOf('. ') + 1, cut.lastIndexOf('\n'), cut.lastIndexOf('? ') + 1);
  return cut.slice(0, end > 80 ? end : cut.lastIndexOf(' ')).trim();
}

const tel = (phone: string) => `[${phone}](tel:${phone.replace(/[^\d+]/g, '')})`;
const tamil = (q: string) => /[\u0B80-\u0BFF]/.test(q);

const ABOUT_SHOP = /\b(tell|about|explain|describe|introduc\w*|details?|info\w*|know)\b.*\b(shop|store|company|business|brand|sss?|yourselves|(you|u)r? furnitures?)\b|\bwhat(’|')?s? (is )?sss?\b|\bwho (is|are) sss?\b|^\s*about( us| you)?\s*[?.!]*$|\b(kadai|company|shop)\b.*\b(pathi|patri|sollu\w*)\b|(கடை|நிறுவன)\S*.*(பற்றி|சொல்)/iu;
const ABOUT_SOFI = /\b(who|what) (are|r) (you|u)\b|\b(your|ur) name\b|\bare (you|u) (a |an )?(real|human|person|robot|bot|ai|machine)\b|\bwho is sofi\b|நீங்கள் யார்|நீ யார்|உங்கள் பெயர்/iu;
const VISIT = /\b(address|location|located|directions?|showroom|visit|timings?|opening|open|hours|closed?|phone|call|contact|whatsapp|number|talk|speak|email)\b|\bwhere\b.*\b(you|u|shop|store|are)\b|\bkadai enga\w*\b|(முகவரி|எங்கே|எங்க|தொலைபேசி|நேரம்|திறந்)/iu;
const NOT_VISIT = /\b(order|track\w*|door|deliver\w*|return\w*|refund\w*)\b/i;
const PAYING = /\b(pay|payments?|upi|cod|cash|emi|instal?lments?|credit card|debit card|net ?banking)\b|(பணம் செலுத்த|கட்டண)/iu;
const INFO = /\b(return\w*|refund\w*|warrant\w*|guarant\w*|cancel\w*|exchang\w*|damag\w*|assembl\w*|install\w*|deliver\w*|shipping|gst|invoice|bill|tax|clean\w*|care|door|lift|slot|choose|choosing|better|best wood|which wood|difference|compare|vs|proprietor|owner|founder|custom\w*|privacy|data)\b|வாரண்டி|உத்தரவாத|திருப்ப|டெலிவரி|ரத்து/iu;
const PRODUCT = /\b(sofas?|beds?|cots?|wardrobes?|almirahs?|mattress\w*|chairs?|tables?|desks?|lamps?|recliners?|dining|cupboards?|bureaus?|shel(f|ves)|racks?|stools?|cabinets?|diwans?|swings?)\b/i;

export function siteAnswer(question: string, f: SiteFacts): SiteAnswer | null {
  const q = question.trim();
  const ta = tamil(q);
  const { store } = f;

  if (ABOUT_SOFI.test(q)) {
    return { strong: true, text: ta
      ? `நான் சோஃபி, ${store.name} கடையின் தானியங்கி உதவியாளர். பொருட்கள், டெலிவரி, வாரண்டி பற்றி கேளுங்கள்.`
      : `I’m Sofi, the automated assistant at ${store.name}, so not a real person. I can help you find furniture, check delivery to your pincode and explain returns or warranty. What are you looking for?` };
  }
  const product = PRODUCT.test(q);
  if (/\b(safe|secure|security|trust\w*)\b/i.test(q) && /\b(card|pay\w*|upi|bank|details)\b/i.test(q)) {
    const p = passages(f.pages).find((x) => x.page.startsWith('Privacy') && /card/i.test(x.text));
    if (p) return { strong: true, text: `${short(p.text)}\n\nMore here: [${p.page}](${p.link})` };
  }
  if (PAYING.test(q) && !/\b(refund|return)/i.test(q)) {
    const ways = [f.payment.online && 'online by UPI, card or net banking', f.payment.cod && 'by cash on delivery, where your pincode allows it'].filter(Boolean).join(', or ');
    const no = [/\b(cod|cash)\b/i.test(q) && !f.payment.cod && 'We don’t take cash on delivery right now.', /\b(emi|instal?lments?)\b/i.test(q) && `For EMI, please ask the shop on ${tel(store.phone)}.`].filter(Boolean).join(' ');
    return { strong: true, text: [no, ways ? `You can pay ${ways}.` : `Please call ${tel(store.phone)} to arrange payment.`].filter(Boolean).join(' ') };
  }
  if (ABOUT_SHOP.test(q) && !INFO.test(q) && !product) {
    const about = f.pages.find((p) => p.slug === 'about');
    const intro = about ? passages([about])[0]?.text : null;
    const sells = f.categories.slice(0, 6).map((c) => `[${c.name}](/shop/${c.slug})`).join(', ');
    return { strong: true, text: ta
      ? `${store.name} சேலத்தில் உள்ள ஒரு ஃபர்னிச்சர் கடை.\n- முகவரி: ${store.address}\n- நேரம்: ${store.supportHours}\n- தொலைபேசி: ${tel(store.phone)}${sells ? `\n- பொருட்கள்: ${sells}` : ''}\n\n[எங்களைப் பற்றி மேலும்](/about)`
      : `${intro ? short(intro) : `${store.name} is a furniture shop. Come and see us at ${store.address}.`}\n\n${sells ? `Online you’ll find ${sells}. ` : ''}Our showroom is open ${store.supportHours}. [More about us](/about)` };
  }
  if (VISIT.test(q) && !NOT_VISIT.test(q)) {
    return { strong: true, text: ta
      ? `எங்கள் ஷோரூம்: ${store.address}\n\nநேரம்: ${store.supportHours}. அழைக்க: ${tel(store.phone)}`
      : `You’ll find us at ${store.address}. We’re open ${store.supportHours}.\n\nCall ${tel(store.phone)}, or [send us a message](/contact).` };
  }

  const info = INFO.test(q);
  // "My sofa came damaged" is about damage; which piece it was doesn't matter.
  const words = tokens(q);
  const asked = [...new Set(info && words.some((w) => w !== 'choose' && !PRODUCT.test(w)) ? words.filter((w) => !PRODUCT.test(w)) : words)];
  if (!asked.length) return null;
  const all = passages(f.pages).map((p) => ({ p, title: new Set(tokens(p.title)), body: new Set(tokens(p.text)) }));
  // A word found in few passages says more about which one is meant.
  const weight = (w: string) => Math.log(1 + (all.length + 1) / (1 + all.filter((x) => x.title.has(w) || x.body.has(w)).length));
  const total = asked.reduce((n, w) => n + weight(w), 0);
  let best: { p: Passage; score: number; cover: number } | null = null;
  for (const x of all) {
    let score = 0;
    let cover = 0;
    for (const w of asked) {
      const inTitle = x.title.has(w);
      if (inTitle || x.body.has(w)) cover += weight(w);
      score += inTitle ? weight(w) * 1.6 : x.body.has(w) ? weight(w) : 0;
    }
    if (score > (best?.score ?? 0)) best = { p: x.p, score, cover: cover / total };
  }
  // Only a buying guide can say what to choose; other pages would just share a word.
  if (best && asked.includes('choose') && !best.p.link.startsWith('/guides/')) return null;
  if (!best || best.cover < (info ? 0.34 : 0.6)) return null;
  // "Teak or sheesham?" matches several headings of one guide: give the start of each, not one of them.
  const sides = all.filter((x) => x.p.link === best.p.link && x.p.heading && tokens(x.p.heading).some((w) => w !== 'choose' && w !== 'wood' && asked.includes(w)));
  const text = best.p.link.startsWith('/guides/') && sides.length > 1
    ? sides.slice(0, 3).map((x) => `- **${x.p.heading}**: ${short(x.p.text, 170)}`).join('\n')
    : short(best.p.text);
  return { text: `${text}\n\nMore here: [${best.p.page}](${best.p.link})`, strong: info || !product };
}
