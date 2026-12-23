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
  { match: /\b(cancel\w*)\b/i, reply: () => 'You can cancel an order from your account until it leaves our warehouse. [Read the cancellation policy](/policies/cancellation).' },
  { match: /\b(return|returns|refunds?|exchange|damaged?|broken|warranty|guarantee)\b/i, reply: STARTERS[3].reply },
  { match: /\b(track|where is my|my order|order status)\b/i, reply: STARTERS[2].reply },
  { match: /\b(pay|payment|payments|upi|cod|cash on delivery|gst|emi)\b/i, reply: () => 'Payment and GST questions are answered in our [frequently asked questions](/faq).' },
  { match: /\b(deliver|delivery|shipping|install|installation|pincode)\b/i, reply: (s) => `${s.freeDeliveryAbove > 0 ? `Delivery is free above ${inr(s.freeDeliveryAbove)}. ` : ''}Type your 6-digit pincode and I’ll check the charge and dates, or read [shipping and delivery](/policies/shipping).` },
  { match: /\b(call|phone|contact|talk|speak|address|showroom|visit|timings?|hours|location|whatsapp)\b/i, reply: contact },
  { match: /^\s*(hi|hii+|hello|hey|vanakkam|namaste)\b[\s!.]*$/i, reply: () => 'Hello! Type a piece of furniture to search for, or your pincode to check delivery.' },
];

// "What furniture do you have", "which products do you sell", "show all categories".
const WHAT_WE_SELL = /\b(what|which)\b.*\b(furnitures?|products?|items?|things|categories|types?)\b.*\b(have|sell|make|available|there)\b|\bwhat (do|can) (you|u) (sell|have|make)\b|\b(all|show|list)\b.*\b(categories|products|furnitures?)\b/i;

function contact(s: PublicSettings) {
  return `Call [${s.store.phone}](tel:${s.store.phone.replace(/[^\d+]/g, '')}) or email [${s.store.email}](mailto:${s.store.email}).\n${s.store.supportHours}\n\nShowroom: ${s.store.address}\n\nYou can also [send us a message](/contact).`;
}

const FILLER = /\b(i|i'm|am|we|need|want|looking|search|find|show|me|for|a|an|the|some|please|buy|to|do|you|have|any|is|are|there|with|my|in|of|can|get)\b/gi;

/** Help without AI: button answers, a pincode check, answers staff taught, common topics, then product search. */
export async function guide(chatId: string, text: string, settings: PublicSettings, signal: AbortSignal): Promise<GuideReply> {
  const starter = STARTERS.find((s) => s.label === text);
  if (starter) return { text: starter.reply(settings) };

  const pin = /(?<!\d)[1-9]\d{5}(?!\d)/.exec(text)?.[0];
  if (pin) {
    const d = await call<Delivery>(`/store/pincodes/${pin}`, { signal });
    return { text: deliveryText(d, pin, settings), sorry: !d.serviceable };
  }

  // If this check fails, the usual help still works.
  const taught = await call<{ answer: string | null }>('/store/chat/taught', { method: 'POST', json: { chatId, question: text }, signal }).catch(() => null);
  if (taught?.answer) return { text: taught.answer, taught: true };
  signal.throwIfAborted();

  if (WHAT_WE_SELL.test(text)) {
    const { categories } = await call<{ categories: { name: string; slug: string }[] }>('/store/navigation', { signal });
    if (categories.length) return { text: `Here’s what we make and sell:\n${categories.slice(0, 12).map((c) => `- [${c.name}](/shop/${c.slug})`).join('\n')}\n\nOr [see everything in the shop](/shop).` };
  }

  const topic = TOPICS.find((t) => t.match.test(text));
  if (topic) return { text: topic.reply(settings) };

  const words = text.replace(/[^\p{L}\p{M}\p{N}\s'-]/gu, ' ').replace(FILLER, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (words.length > 1) {
    const found = await call<{ products: ProductCard[] }>(`/store/search/suggest?q=${encodeURIComponent(words)}`, { signal });
    if (found.products.length) {
      return { text: `These are the closest matches for “${words}”. [See all results](/search?q=${encodeURIComponent(words)}).`, products: found.products.slice(0, 4) };
    }
  }
  return { text: `I couldn’t find a match. Try a simple name like “sofa” or “wardrobe”, [browse the shop](/shop), or call us on ${settings.store.phone}.`, sorry: true, unanswered: true };
}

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
