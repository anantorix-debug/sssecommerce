'use client';

import { ArrowUp, Mic, Package, Phone, RotateCcw, ShieldCheck, Sofa, Square, Truck, X } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { inr } from '@/lib/format';
import type { ProductCard } from '@/lib/types';
import { useSettings } from '../providers';
import { Img } from '../ui/Img';
import { Logo } from '../ui/misc';
import { askAssistant } from './assistant';
import { ChatText } from './ChatText';
import { type GuideReply, guide, STARTERS } from './guide';
import { Mascot, type Mood } from './Mascot';
import { useDictation, VOICE_LANGS } from './useDictation';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  /** Answered without AI (buttons, search, pincode check). */
  guided?: boolean;
  products?: ProductCard[];
}

// Same order as STARTERS.
const STARTER_ICONS = [Sofa, Truck, Package, ShieldCheck, Phone];
const STORE_KEY = 'sss-chat';
const newId = () => Math.random().toString(36).slice(2);

function load(): Message[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE_KEY) ?? '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function ChatPanel({ onClose }: { onClose: () => void }) {
  const settings = useSettings();
  const [messages, setMessages] = useState<Message[]>(load);
  const [input, setInput] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const busy = status !== null;
  const empty = messages.length === 0;
  // Voice typing adds to whatever is already in the box; the shopper checks it and taps send.
  const typed = useRef('');
  const voice = useDictation((heard) => setInput(`${typed.current} ${heard}`.trim().slice(0, 600)));
  const { cancel: cancelVoice } = voice;
  const [feeling, setFeeling] = useState<Mood>('happy');
  // Thinking while it looks things up, talking while words arrive, then a short smile (or a sorry face).
  const mood: Mood = busy ? (status ? 'thinking' : 'talking') : voice.listening ? 'happy' : feeling;
  useEffect(() => {
    if (feeling === 'idle' || busy) return;
    const t = setTimeout(() => setFeeling('idle'), 3500);
    return () => clearTimeout(t);
  }, [feeling, busy]);
  const panel = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    // On phones, focusing the field would throw the keyboard over the greeting.
    if (window.matchMedia('(hover: hover)').matches) field.current?.focus();
    else panel.current?.focus();
    return () => abort.current?.abort();
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORE_KEY, JSON.stringify(messages.filter((m) => m.text).slice(-30)));
    } catch {
      /* private mode: the chat just isn't kept between pages */
    }
    const el = list.current;
    if (el && messages.length) el.scrollTop = el.scrollHeight;
  }, [messages, status]);

  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || abort.current) return;
      cancelVoice();
      const controller = new AbortController();
      abort.current = controller;
      const answerId = newId();
      const history = [...messages, { id: newId(), role: 'user' as const, text }];
      const show = (patch: Partial<Message>) =>
        setMessages((all) =>
          all.some((m) => m.id === answerId)
            ? all.map((m) => (m.id === answerId ? { ...m, ...patch } : m))
            : [...all, { id: answerId, role: 'assistant', text: '', ...patch }],
        );
      const showGuide = (r: GuideReply, intro = '') => {
        show({ text: intro + r.text, products: r.products, guided: true });
        setFeeling(r.sorry ? 'sorry' : 'happy');
      };

      setMessages(history);
      setInput('');
      setStatus('Thinking');
      try {
        const last = messages[messages.length - 1];
        // Fixed buttons, and a pincode we asked for ourselves, never need AI.
        const simple = STARTERS.some((s) => s.label === text) || (/^\d{6}$/.test(text) && (!last || last.guided));
        if (settings.chatAi && !simple) {
          const result = await askAssistant(history, controller.signal, {
            onText: (t) => {
              setStatus('');
              show({ text: t });
            },
            onStatus: setStatus,
          });
          if (controller.signal.aborted) return;
          if (result) {
            setFeeling('happy');
            return show(result);
          }
          showGuide(await guide(text, settings, controller.signal), 'Our assistant is busy, so here is some quick help. ');
        } else {
          showGuide(await guide(text, settings, controller.signal));
        }
      } catch {
        if (controller.signal.aborted) return;
        setFeeling('sorry');
        show({ text: `We couldn’t reach the store just now. Please try again, or call ${settings.store.phone}.`, products: undefined, guided: true });
      } finally {
        if (abort.current === controller) abort.current = null;
        setStatus(null);
      }
    },
    [messages, settings, cancelVoice],
  );

  const restart = () => {
    abort.current?.abort();
    abort.current = null;
    setStatus(null);
    setMessages([]);
    field.current?.focus();
  };
  // On phones the window covers the page, so following a link closes it.
  const onNavigate = () => {
    if (window.innerWidth < 640) onClose();
  };

  return (
    <div
      ref={panel}
      role="dialog"
      aria-label={`Chat with ${settings.store.name}`}
      tabIndex={-1}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      className="fixed inset-x-0 bottom-0 z-[65] flex h-[88svh] flex-col chat-surface overflow-hidden rounded-t-[1.75rem] shadow-[0_28px_80px_-14px_rgb(90_12_20/0.5)] outline-none animate-[sheet-in-bottom_.38s_var(--ease-out-soft)] motion-reduce:animate-none sm:inset-x-auto sm:bottom-6 sm:right-6 sm:h-[min(44.5rem,calc(100svh-3rem))] sm:w-[25.5rem] sm:rounded-[1.75rem] sm:animate-[toast-in_.35s_var(--ease-out-soft)]"
    >
      <header className={`relative flex items-center border-b border-accent/10 bg-white/75 pl-4 pr-2 ${empty ? 'h-[5.5rem]' : 'h-[4.75rem]'}`}>
        {!empty && (
          <span className="jelly h-[3.25rem] w-[3.25rem] shrink-0">
            <Mascot mood={mood} />
          </span>
        )}
        <h2 className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <Logo alt={settings.store.name} className={empty ? 'h-[4.4rem] max-w-none' : 'h-[3.6rem] max-w-none max-[359px]:h-10'} />
        </h2>
        {!empty && (
          <button onClick={restart} className="ml-auto grid h-11 w-11 place-items-center rounded-full text-ink-soft transition-colors hover:bg-accent-soft hover:text-accent" aria-label="Start a new chat">
            <RotateCcw className="h-[18px] w-[18px]" strokeWidth={1.7} />
          </button>
        )}
        <button onClick={onClose} className={`${empty ? 'ml-auto ' : ''}grid h-11 w-11 place-items-center rounded-full text-ink-soft transition-colors hover:bg-accent-soft hover:text-accent`} aria-label="Close chat">
          <X className="h-5 w-5" strokeWidth={1.7} />
        </button>
      </header>

      <div ref={list} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
        {empty && (
          <div className="grid min-h-full content-center justify-items-center gap-4">
            <span className="jelly h-28 w-28">
              <Mascot mood={mood} />
            </span>
            <div className="grid gap-1.5 text-center">
              <p className="font-[family-name:var(--font-display)] text-[1.65rem] leading-tight">Vanakkam!</p>
              <p className="mx-auto max-w-[19rem] text-[0.93rem] leading-relaxed text-ink-soft">
                {settings.chatAi ? 'I’m the shop’s AI assistant. Ask me in English, தமிழ் or any language you like.' : 'Type what you’re looking for, or pick a question.'}
              </p>
            </div>
            <div className="grid w-full grid-cols-2 gap-2.5">
              {STARTERS.map((st, i) => {
                const Icon = STARTER_ICONS[i];
                return (
                  <button
                    key={st.label}
                    onClick={() => send(st.label)}
                    className="group flex min-h-14 items-center gap-2.5 rounded-2xl border border-white bg-white/80 px-3 py-2 text-left text-[0.87rem] font-medium leading-tight shadow-[0_6px_18px_-10px_rgb(142_16_18/0.4)] transition-[background-color,color,translate] duration-300 last:odd:col-span-2 last:odd:justify-center hover:-translate-y-0.5 hover:bg-accent hover:text-white"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent transition-colors group-hover:bg-white/20 group-hover:text-white">
                      <Icon className="h-[18px] w-[18px]" strokeWidth={1.7} />
                    </span>
                    {st.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <div className="grid gap-4" role="log" aria-live="polite" aria-busy={busy}>
          {messages.map((m) =>
            m.role === 'user' ? (
              <p key={m.id} className="ml-10 justify-self-end whitespace-pre-wrap break-words rounded-3xl rounded-br-md bg-gradient-to-br from-[#B3202F] to-accent-strong px-4 py-2.5 text-[0.93rem] text-white shadow-[0_8px_20px_-10px_rgb(142_16_18/0.7)]">
                {m.text}
              </p>
            ) : (
              <div key={m.id} className="grid min-w-0 gap-2.5">
                <Bubble>
                  <ChatText text={m.text} onNavigate={onNavigate} />
                </Bubble>
                {m.products?.map((p) => <ProductRow key={p.id} product={p} onNavigate={onNavigate} />)}
              </div>
            ),
          )}
          {status && (
            <p className="flex items-center gap-2 justify-self-start rounded-3xl rounded-bl-md bg-white/85 px-4 py-2.5 text-[0.85rem] text-ink-soft">
              <span aria-hidden className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-accent motion-reduce:animate-none" style={{ animationDelay: `${i * 0.14}s` }} />
                ))}
              </span>
              {status}
            </p>
          )}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
        className="border-t border-accent/10 bg-white/75 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        {voice.supported && (voice.listening || voice.error || empty) && (
          <div className="mb-2.5 flex min-h-9 items-center justify-between gap-3 px-1">
            <p role="status" className="text-[0.84rem] text-ink-soft">
              {voice.error ?? (!voice.listening ? 'Voice typing' : voice.lang === 'ta-IN' ? 'கேட்கிறேன்… பேசுங்கள்' : 'Listening… speak now')}
            </p>
            <div role="group" aria-label="Voice language" className="flex shrink-0 rounded-full border border-line-strong bg-white p-0.5">
              {VOICE_LANGS.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  lang={l.code}
                  aria-pressed={voice.lang === l.code}
                  onClick={() => voice.setLang(l.code)}
                  className={`min-h-8 rounded-full px-3 text-[0.8rem] font-medium ${voice.lang === l.code ? 'bg-accent text-white' : 'text-ink-soft hover:text-ink'}`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="flex items-end gap-1.5 rounded-[1.75rem] border border-line-strong bg-white p-1.5 pl-4 transition-shadow focus-within:border-accent focus-within:shadow-[0_0_0_4px_rgb(142_16_18/0.1)]">
          <textarea
            ref={field}
            value={input}
            onChange={(e) => {
              cancelVoice(); // typing takes over from speaking
              setInput(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send(input);
              }
            }}
            rows={1}
            maxLength={600}
            placeholder={settings.chatAi ? 'Ask about furniture or delivery' : 'Try “teak bed” or your pincode'}
            aria-label="Your message"
            className="field-sizing-content max-h-28 min-h-10 min-w-0 flex-1 resize-none bg-transparent py-2 text-base outline-none placeholder:text-muted"
          />
          {voice.supported && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (voice.listening) return voice.stop();
                typed.current = input.trim();
                voice.start();
              }}
              aria-pressed={voice.listening}
              aria-label={voice.listening ? 'Stop listening' : `Speak in ${VOICE_LANGS.find((l) => l.code === voice.lang)!.name}`}
              className={`grid h-10 w-10 shrink-0 place-items-center rounded-full transition-colors disabled:text-muted ${voice.listening ? 'bg-accent-soft text-accent' : 'text-ink-soft hover:bg-paper-2 hover:text-ink'}`}
            >
              {voice.listening ? <Square className="h-4 w-4 animate-pulse fill-current motion-reduce:animate-none" /> : <Mic className="h-5 w-5" strokeWidth={1.7} />}
            </button>
          )}
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label="Send"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-white transition-colors hover:bg-accent-strong disabled:bg-line-strong"
          >
            <ArrowUp className="h-5 w-5" strokeWidth={2} />
          </button>
        </div>
        <p className="mt-2 px-2 text-center text-[0.72rem] text-ink-soft">{settings.chatAi && 'AI can make mistakes, so check key details before you order. '}Please don’t share card, OTP or password details here.</p>
      </form>
    </div>
  );
}

function Bubble({ children }: { children: React.ReactNode }) {
  return <div className="mr-8 min-w-0 justify-self-start break-words rounded-3xl rounded-bl-md bg-white px-4 py-3 text-[0.93rem] leading-relaxed shadow-[0_6px_18px_-12px_rgb(90_12_20/0.45)]">{children}</div>;
}

function ProductRow({ product: p, onNavigate }: { product: ProductCard; onNavigate: () => void }) {
  return (
    <Link href={`/products/${p.slug}`} onClick={onNavigate} className="group mr-8 flex items-center gap-3 overflow-hidden rounded-2xl border border-white bg-white pr-4 shadow-[0_6px_18px_-12px_rgb(90_12_20/0.45)] transition-colors hover:border-accent">
      <span className="relative h-20 w-20 shrink-0 overflow-hidden bg-paper-2">
        <Img image={p.image} alt="" sizes="80px" className="object-cover transition-[scale] duration-500 group-hover:scale-105" />
      </span>
      <span className="grid min-w-0 gap-0.5 py-2">
        <span className="line-clamp-2 text-[0.9rem] font-medium leading-snug">{p.name}</span>
        <span className="text-[0.88rem] tabular">{inr(p.price)}</span>
      </span>
    </Link>
  );
}
