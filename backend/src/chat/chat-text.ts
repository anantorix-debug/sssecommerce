/** Text helpers for the shop chat: hiding personal details, and matching questions to taught answers. */

const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu;
const CARD = /(?<!\d)\d{4}(?:[ -]?\d{4}){2}(?:[ -]?\d{1,7})?(?!\d)/g; // cards and Aadhaar
const PHONE = /(?<!\d)(?:\+?91[ -]?|0)?[6-9]\d{4}[ -]?\d{5}(?!\d)/g;
const PHONE_GROUPED = /(?<!\d)(?:\+?91[ -]?|0)?[6-9]\d{2}[ -]\d{3}[ -]\d{4}(?!\d)/g;
const LONG_NUMBER = /(?<!\d)\d{8,}(?!\d)/g;

const digits = (s: string) => s.replace(/\D/g, '').slice(-10);

/** Hides emails, phone numbers and card-length numbers. The shop's own contacts (`keep`) stay readable. */
export function maskPersonal(text: string, keep: string[] = []): string {
  const kept = new Set(keep.flatMap((k) => [k.toLowerCase(), digits(k)]).filter(Boolean));
  const hide = (label: string) => (m: string) => (kept.has(m.toLowerCase()) || (digits(m).length === 10 && kept.has(digits(m))) ? m : label);
  return text
    .replace(EMAIL, hide('[email hidden]'))
    .replace(CARD, hide('[number hidden]'))
    .replace(PHONE, hide('[phone hidden]'))
    .replace(PHONE_GROUPED, hide('[phone hidden]'))
    .replace(LONG_NUMBER, hide('[number hidden]'));
}

// Words that carry no meaning of their own in a shop question.
const FILLER = new Set(
  'a an the is are am was do does did can could will would shall should i we you me my your our us it this that of for to in on at with and or any some have has had there be please pls sir madam hi hello tell know want need give get available possible what how much many which when where'.split(' '),
);

function words(text: string): Set<string> {
  const all = text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
  const main = all.filter((w) => !FILLER.has(w));
  // A question made only of small words ("how much is it") is compared as written.
  return new Set((main.length ? main : all).map((w) => (/^[a-z]{4,}s$/.test(w) && !w.endsWith('ss') ? w.slice(0, -1) : w)));
}

/** 0 to 1: how much of the meaningful wording two questions share. */
export function similarity(a: string, b: string): number {
  const x = words(a);
  const y = words(b);
  if (!x.size || !y.size) return 0;
  let shared = 0;
  for (const w of x) if (y.has(w)) shared++;
  return (2 * shared) / (x.size + y.size);
}

// Strict on purpose: a wrong taught answer is worse than none. Staff add other wordings as phrases.
const MATCH = 0.85;

export function bestMatch<T extends { question: string; phrases: string[] }>(text: string, answers: T[]): T | null {
  let best: T | null = null;
  let top = MATCH;
  for (const a of answers) {
    const score = Math.max(...[a.question, ...a.phrases].map((p) => similarity(text, p)));
    if (score >= top && (score > top || !best)) {
      best = a;
      top = score;
    }
  }
  return best;
}
