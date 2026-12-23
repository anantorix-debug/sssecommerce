import type { ProductCard } from '@/lib/types';

interface Turn {
  role: 'user' | 'assistant';
  text: string;
}
type ChatEvent = { type: 'text' | 'status'; text: string } | { type: 'products'; products: ProductCard[] } | { type: 'done' | 'error' };

const MAX_TURNS = 12;

/** Streams one AI answer. Returns null when the assistant can't answer, so the caller can offer guided help instead. */
export async function askAssistant(
  chatId: string,
  history: Turn[],
  signal: AbortSignal,
  on: { onText: (full: string) => void; onStatus: (s: string) => void; /** Free questions a guest has left today. */ onLeft: (n: number) => void },
): Promise<{ text: string; products?: ProductCard[] } | 'sign-in' | null> {
  // Only recent turns are sent, starting from something the shopper said.
  let turns = history.filter((m) => m.text.trim()).slice(-MAX_TURNS);
  turns = turns.slice(turns.findIndex((m) => m.role === 'user'));
  try {
    const res = await fetch('/api/store/chat', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' },
      body: JSON.stringify({ chatId, messages: turns.map(({ role, text }) => ({ role, text: text.slice(0, 6000) })) }),
      signal,
    });
    if (res.status === 401) return 'sign-in';
    if (!res.ok || !res.body) return null;
    const left = res.headers.get('X-Chat-Left');
    if (left !== null) on.onLeft(Number(left));

    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = '';
    let text = '';
    let products: ProductCard[] | undefined;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return null; // the connection dropped before the answer finished
      buffer += value;
      const lines = buffer.split('\n');
      buffer = lines.pop()!;
      for (const line of lines) {
        if (!line) continue;
        const e = JSON.parse(line) as ChatEvent;
        if (e.type === 'text') on.onText((text += e.text));
        else if (e.type === 'status') on.onStatus(e.text);
        else if (e.type === 'products') products = e.products;
        else return e.type === 'done' ? { text, products } : null;
      }
    }
  } catch {
    return null;
  }
}
