import { call } from '@/lib/client';
import { arrivalRange, inr } from '@/lib/format';
import type { Delivery, ProductCard, PublicSettings } from '@/lib/types';

export interface GuideReply {
  text: string;
  products?: ProductCard[];
  /** We couldn't help with this one. */
  sorry?: boolean;
  /** Nothing matched: staff see this question in the admin and can teach an answer. */
  unanswered?: boolean;
  /** Written by staff; the server has already saved it. */
  taught?: boolean;
}

/** Opening buttons. They are answered here, without AI. */
export const STARTERS: { label: string; reply: (s: PublicSettings) => string }[] = [
  { label: 'Help me choose', reply: () => 'What are you looking for? Type a piece of furniture, like “teak bed” or “recliner sofa”, or [see everything in the shop](/shop).' },
  { label: 'Check delivery', reply: () => 'What’s your 6-digit pincode? I’ll check the delivery charge and dates.' },
  { label: 'Track my order', reply: () => 'You can [track your order here](/track). Keep your order number and email ready.' },
  { label: 'Returns and warranty', reply: () => 'Here are our policies:\n- [Returns and refunds](/policies/returns)\n- [Cancellation](/policies/cancellation)\n- [Warranty](/policies/warranty)' },
  { label: 'Talk to the shop', reply: contact },
];

// Checked in order, so "cancel my order" reaches cancellation before tracking.
const TOPICS: { match: RegExp; reply: (s: PublicSettings) => string }[] = [
  { match: /\b(cancel\w*)\b/i, reply: () => 'You can cancel from your account any time before the order leaves our warehouse. [Here’s the cancellation policy](/policies/cancellation).' },
  { match: /\b(track|where is my|my order|order status)\b/i, reply: STARTERS[2].reply },
  { match: /\b(deliver|delivery|shipping|install|installation|pincode)\b/i, reply: (s) => `${s.freeDeliveryAbove > 0 ? `Delivery is free above ${inr(s.freeDeliveryAbove)}. ` : ''}Send me your 6-digit pincode and I’ll check the charge and dates for you.` },
  { match: /\b(return|returns|refunds?|exchange|damaged?|broken|warranty|guarantee)\b/i, reply: STARTERS[3].reply },
];

// Everyday chat, answered before anything is looked up.
const SMALL_TALK: { match: RegExp; reply: string }[] = [
  { match: /^\s*(hi+|hello|hey|vanakkam|namaste|good (morning|afternoon|evening))\b[\s!.]*(there|sofi|sir|madam|mam)?[\s!.]*$/i, reply: 'Hello! What are you shopping for today? You can also send me your pincode and I’ll check delivery.' },
  { match: /^\s*(வணக்கம்|ஹலோ|ஹாய்)[\s!.]*$/, reply: 'வணக்கம்! என்ன ஃபர்னிச்சர் தேடுறீங்க? பின்கோடு அனுப்பினா டெலிவரியும் பார்த்துச் சொல்றேன்.' },
  { match: /^\s*((ok(ay)?|great|super|nice|good)[\s,!.]*)?(thanks?|thank you|thx|tq|nandri|நன்றி)\b.{0,20}$/iu, reply: 'You’re welcome! Anything else I can help you find?' },
  { match: /^\s*நன்றி[\s!.]*$/, reply: 'மகிழ்ச்சி! வேற ஏதாவது வேணுமா?' },
  { match: /^\s*(ok(ay)?|fine|good|nice|super|cool)[\s!.]*$/i, reply: 'Great! Tell me if you’d like to see anything else.' },
  { match: /^\s*(bye|good ?bye|good night|see you)\b.{0,15}$/i, reply: 'Bye! Come back any time, or drop in at our showroom.' },
  { match: /^\s*how are (you|u)[\s?!.]*$/i, reply: 'All good here, thanks for asking! What can I help you find?' },
];

/** "under 20000", "below 25k", "within 1.5 lakh": the budget in paise, and the words without it. */
export function budget(text: string): { max: number; rest: string } | null {
  const m = /\b(?:under|below|less than|within|up ?to|max(?:imum)?|budget(?: of| is)?)\s*(?:rs\.?|inr|₹)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|lakhs?|lacs?)?\b/i.exec(text);
  if (!m) return null;
  const unit = m[2]?.toLowerCase();
  const rupees = Number(m[1].replace(/,/g, '')) * (!unit ? 1 : unit === 'k' || unit === 'thousand' ? 1000 : 100_000);
  return rupees >= 500 && rupees <= 10_000_000 ? { max: Math.round(rupees * 100), rest: `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}` } : null;
}

// "What furniture do you have", "which products do you sell", "show all categories".
const WHAT_WE_SELL = /\b(what|which)\b.*\b(furnitures?|products?|items?|things|categories|types?)\b.*\b(have|sell|make|available|there)\b|\bwhat (do|can) (you|u) (sell|have|make)\b|\b(all|show|list)\b.*\b(categories|products|furnitures?)\b/i;

function contact(s: PublicSettings) {
  return `Call [${s.store.phone}](tel:${s.store.phone.replace(/[^\d+]/g, '')}) or email [${s.store.email}](mailto:${s.store.email}).\n${s.store.supportHours}\n\nShowroom: ${s.store.address}\n\nYou can also [send us a message](/contact).`;
}

const FILLER = /\b(i|i'm|am|we|need|want|looking|search|find|show|me|for|a|an|the|some|please|buy|to|do|you|have|any|is|are|there|with|my|in|of|can|get|what|which|how|much|price|cost|rate|best|good|nice|cheap|choose|which|better|tell|about|kaattu|kaminga|venum|iruka|irukka)\b/gi;
const wordsOf = (text: string) => text.replace(/[^\p{L}\p{M}\p{N}\s'-]/gu, ' ').replace(FILLER, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);

/** Help without AI: button answers, a pincode check, answers staff taught, common topics, then product search. */
export async function guide(chatId: string, text: string, settings: PublicSettings, signal: AbortSignal): Promise<GuideReply> {
  const starter = STARTERS.find((s) => s.label === text);
  if (starter) return { text: starter.reply(settings) };

  const pin = /(?<!\d)[1-9]\d{5}(?!\d)/.exec(text)?.[0];
  if (pin) {
    const d = await call<Delivery>(`/store/pincodes/${pin}`, { signal });
    return { text: deliveryText(d, pin, settings), sorry: !d.serviceable };
  }

  const chat = SMALL_TALK.find((t) => t.match.test(text));
  if (chat) return { text: chat.reply };

  // Staff's taught answers first, then the shop's own pages. If this check fails, the usual help still works.
  const taught = await call<{ answer: string | null; site?: { text: string; strong: boolean } | null }>('/store/chat/taught', { method: 'POST', json: { chatId, question: text }, signal }).catch(() => null);
  if (taught?.answer) return { text: taught.answer, taught: true };
  signal.throwIfAborted();

  if (WHAT_WE_SELL.test(text)) {
    const { categories } = await call<{ categories: { name: string; slug: string }[] }>('/store/navigation', { signal });
    if (categories.length) return { text: `Here’s what we have online:\n${categories.slice(0, 12).map((c) => `- [${c.name}](/shop/${c.slug})`).join('\n')}\n\nOr [see everything in the shop](/shop).` };
  }

  // "Where is my order" and cancelling need the shopper's own order page, not a policy.
  const own = TOPICS.slice(0, 2).find((t) => t.match.test(text));
  if (own) return { text: own.reply(settings) };
  if (taught?.site?.strong) return { text: taught.site.text };

  const limit = budget(text);
  if (limit) {
    const q = wordsOf(limit.rest);
    const list = await call<{ items: ProductCard[] }>(`/store/products?pageSize=4&maxPrice=${limit.max}${q ? `&q=${encodeURIComponent(q)}` : ''}`, { signal });
    const what = q ? `“${q}”` : 'furniture';
    if (list.items.length) return { text: `Here’s ${what} within ${inr(limit.max)}. Prices can change with the size you pick, so open one to check.`, products: list.items };
    return { text: `I don’t see ${what} within ${inr(limit.max)} online right now. Would a slightly higher budget work? You can also [browse the shop](/shop) or call us on ${settings.store.phone}.` };
  }

  const topic = TOPICS.find((t) => t.match.test(text));
  if (topic) return { text: topic.reply(settings) };

  const words = wordsOf(text);
  if (words.length > 1) {
    const found = await call<{ products: ProductCard[] }>(`/store/search/suggest?q=${encodeURIComponent(words)}`, { signal });
    if (found.products.length) {
      const products = found.products.slice(0, 4);
      // The search also matches descriptions, so say plainly when none of these is the thing they asked for.
      const kind = KIND.exec(words)?.[1].toLowerCase().replace(/s$/, '');
      const sold = !kind || products.some((p) => `${p.name} ${p.category.name}`.toLowerCase().includes(kind));
      if (!sold) return { text: `We don’t have a ${kind} listed online right now. Please call us on ${settings.store.phone}, as the showroom may have more. Meanwhile, these are related:`, products };
      return { text: `Here’s what I found for “${words}”. [See all results](/search?q=${encodeURIComponent(words)}).`, products };
    }
  }
  if (taught?.site) return { text: taught.site.text };
  return { text: TAMIL.test(text)
    ? `மன்னிக்கவும், இது எனக்குச் சரியாகத் தெரியவில்லை. ${settings.store.phone} என்ற எண்ணில் எங்களை அழையுங்கள், அல்லது [கடையைப் பாருங்கள்](/shop).`
    : `Sorry, I’m not sure about that one. You can call us on ${settings.store.phone}, or ask me about a piece of furniture, delivery, payment, returns or warranty.`, sorry: true, unanswered: true };
}

const TAMIL = /[\u0B80-\u0BFF]/;
const KIND = /\b(sofas?|recliners?|beds?|cots?|wardrobes?|mattress|chairs?|tables?|desks?|lamps?|shelf|cabinets?|stools?|diwans?)\b/i;

function deliveryText(d: Delivery, pin: string, s: PublicSettings) {
  if (!d.serviceable) return `Sorry, we can’t deliver to ${pin} at the moment. Please check the number, or call ${s.store.phone} and we’ll see what we can do.`;
  const place = [d.area, d.city].filter(Boolean).join(', ');
  const lines = [`Yes, we deliver to **${pin}**${place ? ` (${place})` : ''}.`];
  if (d.deliveryFee !== undefined) lines.push(`- Delivery charge: ${d.deliveryFee > 0 ? inr(d.deliveryFee) : 'free'}${d.deliveryFee > 0 && s.freeDeliveryAbove > 0 ? `, free above ${inr(s.freeDeliveryAbove)}` : ''}`);
  if (d.estimate) lines.push(`- Usual arrival: ${arrivalRange(d.estimate.from, d.estimate.to)}. Made-to-order pieces take longer.`);
  lines.push(`- Cash on delivery: ${d.codAvailable ? 'available' : 'not available'}`);
  return lines.join('\n');
}

/** Saves a guided answer for shop staff to read. Never holds up or breaks the chat. */
export function reportGuided(chatId: string, question: string, r: GuideReply) {
  if (r.taught) return;
  void call('/store/chat/guided', { method: 'POST', json: { chatId, question, answer: r.text, unanswered: r.unanswered ?? false }, keepalive: true }).catch(() => undefined);
}
