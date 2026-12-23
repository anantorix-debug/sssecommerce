'use client';

import { ArrowUp, ChevronLeft, ChevronRight, History, Mic, Package, Phone, RotateCcw, ShieldCheck, Sofa, Square, Truck, UserRound, Volume2, VolumeX, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { call } from '@/lib/client';
import { inr } from '@/lib/format';
import type { ProductCard } from '@/lib/types';
import { useSession, useSettings } from '../providers';
import { Img } from '../ui/Img';
import { Logo } from '../ui/misc';
import { askAssistant } from './assistant';
import { ChatText } from './ChatText';
import { type GuideReply, guide, reportGuided, STARTERS } from './guide';
import { Mascot, type Mood } from './Mascot';
import { smileSound, setSoundOn, soundOn } from './smile';
import { type PastChat, PastChats } from './PastChats';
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
const ID_KEY = 'sss-chat-id';
const OWNER_KEY = 'sss-chat-user';
const DRAFT_KEY = 'sss-chat-draft';
const RESUME_KEY = 'sss-chat-resume';
/** Same as chatGuest in the API's rate limits, which does the counting. */
const GUEST_QUESTIONS = 5;
const newId = () => Math.random().toString(36).slice(2);

function load(): Message[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE_KEY) ?? '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

/** A random id for this conversation, so staff can read its messages together. It says nothing about the shopper. */
function chatId(fresh = false): string {
  const make = () => {
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    return [...b].map((x, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + x.toString(16).padStart(2, '0')).join('');
  };
  try {
    const saved = fresh ? null : sessionStorage.getItem(ID_KEY);
    if (saved) return saved;
    const id = make();
    sessionStorage.setItem(ID_KEY, id);
    return id;
  } catch {
    return make();
  }
}

export function ChatPanel({ onClose, closing, raised, leftSide }: { onClose: () => void; closing: boolean; raised: boolean; leftSide?: boolean }) {
  const settings = useSettings();
  const { user, ready } = useSession();
  // The page may have been built before AI was switched on or off, so ask each time the chat opens.
  const [ai, setAi] = useState(settings.chatAi);
  // Guests get a few AI questions a day, then sign in to go on. The server counts; null means no limit or not known yet.
  const [left, setLeft] = useState<number | null>(null);
  const locked = ai && ready && !user && left === 0;
  const [past, setPast] = useState<PastChat[]>([]);
  const [showPast, setShowPast] = useState(false);
  const [pastError, setPastError] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>(load);
  const session = useRef('');
  const [input, setInput] = useState(() => {
    try {
      const draft = sessionStorage.getItem(DRAFT_KEY) ?? '';
      sessionStorage.removeItem(DRAFT_KEY);
      return draft;
    } catch {
      return '';
    }
  });
  const pathname = usePathname();
  const [status, setStatus] = useState<string | null>(null);
  const busy = status !== null;
  // The back button returns to the welcome screen without losing the chat.
  const [home, setHome] = useState(false);
  const empty = home || messages.length === 0;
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
  const smiling = mood === 'happy' && !voice.listening;
  useEffect(() => {
    if (smiling && !closing) smileSound();
  }, [smiling, closing]);
  const [sound, setSound] = useState(soundOn);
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
    if (el) el.scrollTop = messages.length && !home ? el.scrollHeight : 0;
  }, [messages, status, home]);

  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || abort.current) return;
      const last = messages[messages.length - 1];
      // Fixed buttons, and a pincode we asked for ourselves, never need AI.
      const simple = STARTERS.some((s) => s.label === text) || (/^\d{6}$/.test(text) && (!last || last.guided));
      if (locked && !simple) return; // the sign-in card is showing
      cancelVoice();
      const controller = new AbortController();
      abort.current = controller;
      const id = (session.current ||= chatId());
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
        reportGuided(id, text, r);
      };

      setMessages(history);
      setHome(false);
      setShowPast(false);
      setInput('');
      setStatus('Thinking');
      try {
        if (ai && !simple) {
          const result = await askAssistant(id, history, controller.signal, {
            onText: (t) => {
              setStatus('');
              show({ text: t });
            },
            onStatus: setStatus,
            onLeft: setLeft,
          });
          if (controller.signal.aborted) return;
          if (result === 'sign-in') {
            // Put the question back so it's ready to send after signing in.
            setLeft(0);
            setMessages(messages);
            setInput(text);
            return;
          }
          if (result) {
            setFeeling('happy');
            return show(result);
          }
          showGuide(await guide(id, text, settings, controller.signal), 'Our assistant is busy, so here is some quick help. ');
        } else {
          showGuide(await guide(id, text, settings, controller.signal));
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
    [messages, settings, cancelVoice, ai, locked],
  );

  const userId = user?.id ?? null;
  // On a shared computer, one person's chat must not stay on screen for the next.
  useLayoutEffect(() => {
    if (!ready) return;
    try {
      const owner = sessionStorage.getItem(OWNER_KEY);
      if (owner && owner !== userId) {
        abort.current?.abort();
        abort.current = null;
        setStatus(null);
        setMessages([]);
        session.current = chatId(true);
      }
      if (userId) sessionStorage.setItem(OWNER_KEY, userId);
      else sessionStorage.removeItem(OWNER_KEY);
    } catch {
      /* private mode keeps nothing between pages anyway */
    }
  }, [ready, userId]);

  // Refreshed whenever the welcome screen shows, so a chat just finished is in the list.
  useEffect(() => {
    if (!ready) return;
    let live = true;
    call<{ ai: boolean; guestLeft: number | null; chats: PastChat[] }>('/store/chat')
      .then((r) => {
        if (!live) return;
        setAi(r.ai);
        setLeft(r.guestLeft);
        setPast(userId ? r.chats : []);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [ready, userId, empty]);

  const openPast = async (id: string) => {
    setPastError(null);
    try {
      const chat = await call<{ id: string; exchanges: { id: string; question: string; answer: string; source: string }[] }>(`/store/chat/${id}`);
      session.current = chat.id;
      try {
        sessionStorage.setItem(ID_KEY, chat.id);
      } catch {
        /* the chat still continues while this window is open */
      }
      setMessages(
        chat.exchanges.flatMap((e) => [
          { id: `${e.id}-q`, role: 'user' as const, text: e.question },
          { id: `${e.id}-a`, role: 'assistant' as const, text: e.answer, guided: e.source !== 'AI' },
        ]),
      );
      setShowPast(false);
      setHome(false);
    } catch {
      setPastError('We couldn’t open that chat. Please try again.');
    }
  };
  const deletePast = async (id: string) => {
    if (!window.confirm('Delete this chat? This can’t be undone.')) return;
    setPastError(null);
    try {
      await call(`/store/chat/${id}`, { method: 'DELETE' });
      setPast((all) => all.filter((c) => c.id !== id));
    } catch {
      setPastError('We couldn’t delete that chat. Please try again.');
    }
  };

  const restart = () => {
    abort.current?.abort();
    abort.current = null;
    setStatus(null);
    setMessages([]);
    session.current = chatId(true);
    setShowPast(false);
    setHome(false);
    field.current?.focus();
  };
  // On phones the window covers the page, so following a link closes it.
  const onNavigate = () => {
    if (window.innerWidth < 640) onClose();
  };

  // Once locked, the box stays only to answer something we asked, like a pincode.
  const showField = !locked || Boolean(messages[messages.length - 1]?.guided);
  const goSignIn = () => {
    try {
      sessionStorage.setItem(RESUME_KEY, '1');
      sessionStorage.setItem(DRAFT_KEY, input);
    } catch {
      /* private mode: they reopen the chat themselves */
    }
    onClose(); // it would cover the sign-in form
  };
  const given = user?.name?.trim().split(/\s+/)[0].slice(0, 20);
  const firstName = given && given[0].toUpperCase() + given.slice(1);

  return (
    <div
      ref={panel}
      role="dialog"
      aria-label="Chat with Sofi"
      tabIndex={-1}
      data-closing={closing || undefined}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      className={`fixed inset-x-0 bottom-0 z-[65] h-[88svh] ios-panel overflow-hidden rounded-t-[2.25rem] outline-none sm:inset-x-auto sm:bottom-[var(--chat-bottom)] sm:right-4 sm:h-[min(44.5rem,calc(100svh-var(--chat-bottom)-1rem))] sm:w-[25.5rem] sm:rounded-[2.25rem] ${leftSide ? 'lg:left-6 lg:right-auto lg:[transform-origin:2.6rem_calc(100%+3.4rem)]' : 'lg:right-6'} ${
        // On larger screens it sits just above the character, which stays in view.
        raised ? '[--chat-bottom:10.75rem] lg:[--chat-bottom:12rem]' : '[--chat-bottom:5.75rem] lg:[--chat-bottom:7.5rem]'
      }`}
    >
    {/* One scroller: messages slide under the glass bars at the top and bottom. */}
    <div ref={list} className="flex h-full flex-col overflow-y-auto overscroll-contain [scrollbar-width:none]">
      <header className={`ios-bar sticky top-0 z-10 flex shrink-0 items-center gap-2 px-4 ${empty ? 'h-[5.5rem]' : 'h-[4.75rem]'}`}>
        {!empty && (
          <>
            <button
              onClick={() => {
                setHome(true);
                panel.current?.focus({ preventScroll: true }); // this button goes away
              }}
              aria-label="Back to the start"
              className="ios-tile grid h-10 w-10 shrink-0 place-items-center rounded-full hover:text-accent"
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={1.8} />
            </button>
            <span className="jelly h-11 w-11 shrink-0 max-[359px]:hidden">
              <Mascot mood={mood} />
            </span>
          </>
        )}
        {empty && (
          <button
            onClick={() => {
              setSoundOn(!sound);
              setSound(!sound);
              if (!sound) smileSound(0);
            }}
            aria-pressed={sound}
            aria-label="Smile sound"
            title={sound ? 'Turn sound off' : 'Turn sound on'}
            className="ios-tile grid h-10 w-10 place-items-center rounded-full hover:text-accent"
          >
            {sound ? <Volume2 className="h-[18px] w-[18px]" strokeWidth={1.7} /> : <VolumeX className="h-[18px] w-[18px]" strokeWidth={1.7} />}
          </button>
        )}
        <h2 className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <Logo alt={settings.store.name} className={empty ? 'h-[4.4rem] max-w-none' : 'h-[3.6rem] max-w-none max-sm:h-[3rem] max-[359px]:h-9'} />
        </h2>
        {!empty && (
          <button onClick={restart} className="ios-tile ml-auto grid h-10 w-10 place-items-center rounded-full hover:text-accent" aria-label="Start a new chat">
            <RotateCcw className="h-[18px] w-[18px]" strokeWidth={1.7} />
          </button>
        )}
        <button onClick={onClose} className={`${empty ? 'ml-auto ' : ''}ios-tile grid h-10 w-10 place-items-center rounded-full hover:text-accent`} aria-label="Close chat">
          <X className="h-5 w-5" strokeWidth={1.7} />
        </button>
      </header>

      <div className="grid flex-1 content-start px-4 py-4">
        {empty && showPast && (
          <PastChats chats={past} error={pastError} onOpen={openPast} onDelete={deletePast} onBack={() => setShowPast(false)} />
        )}
        {empty && !showPast && (
          <div className="grid justify-items-center gap-4 self-center">
            <span className={`jelly ${messages.length ? 'h-14 w-14' : 'h-28 w-28'} sm:[@media(max-height:780px)]:hidden`}>
              <Mascot mood={mood} />
            </span>
            <div className="grid gap-1.5 text-center">
              <p className="font-[family-name:var(--font-display)] text-[1.65rem] leading-tight">{firstName ? `Hello, ${firstName}!` : 'Hello!'}</p>
              <p className="mx-auto max-w-[19rem] text-[0.93rem] leading-relaxed">
                {ai ? 'I’m Sofi, your AI sales assistant at SSS Furniture. Ask me in English or தமிழ்.' : 'I’m Sofi from SSS Furniture. Tell me what you’re looking for, or pick a question.'}
              </p>
            </div>
            {messages.length > 0 && (
              <button onClick={() => setHome(false)} className="ios-tile flex min-h-14 w-full items-center gap-3 rounded-[1.35rem] py-2 pl-4 pr-3 text-left">
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <span className="text-[0.9rem] font-medium">Continue your chat</span>
                  <span className="truncate text-[0.8rem]">{messages.findLast((m) => m.role === 'user')?.text}</span>
                </span>
                <ChevronRight aria-hidden className="h-4 w-4 shrink-0" strokeWidth={1.8} />
              </button>
            )}
            <div className="grid w-full grid-cols-2 gap-2.5">
              {STARTERS.map((st, i) => {
                const Icon = STARTER_ICONS[i];
                return (
                  <button
                    key={st.label}
                    onClick={() => send(st.label)}
                    className="group flex min-h-14 items-center gap-2.5 ios-tile rounded-[1.35rem] px-3 py-2 text-left text-[0.87rem] font-medium leading-tight last:odd:col-span-2 last:odd:justify-center"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#C22A3C] to-accent text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_4px_10px_-4px_rgb(142_16_18/0.6)]">
                      <Icon className="h-[18px] w-[18px]" strokeWidth={1.7} />
                    </span>
                    {st.label}
                  </button>
                );
              })}
              {past.length > 0 && (
                <button onClick={() => setShowPast(true)} className="ios-tile flex min-h-14 items-center gap-2.5 rounded-[1.35rem] px-3 py-2 text-left text-[0.87rem] font-medium leading-tight">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#C22A3C] to-accent text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_4px_10px_-4px_rgb(142_16_18/0.6)]">
                    <History className="h-[18px] w-[18px]" strokeWidth={1.7} />
                  </span>
                  Your past chats
                </button>
              )}
            </div>
          </div>
        )}
        <div className={home ? 'hidden' : 'grid gap-4'} role="log" aria-live="polite" aria-busy={busy}>
          {messages.map((m) =>
            m.role === 'user' ? (
              <div key={m.id} className="ml-6 flex items-end justify-end gap-2">
              <p className="min-w-0 whitespace-pre-wrap break-words rounded-3xl rounded-br-md bg-gradient-to-br from-[#B3202F] to-accent-strong px-4 py-2.5 text-[0.93rem] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_8px_20px_-10px_rgb(142_16_18/0.7)]">
                {m.text}
              </p>
              <span aria-hidden className="grid h-8 w-8 shrink-0 select-none place-items-center rounded-full bg-gradient-to-b from-[#F3DDB4] to-brass-soft text-[0.85rem] font-semibold text-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.8),0_4px_10px_-4px_rgb(70_12_18/0.5)]">
                {firstLetter(user?.name || user?.email) ?? <UserRound className="h-4 w-4" strokeWidth={2} />}
              </span>
              </div>
            ) : (
              <div key={m.id} className="grid min-w-0 gap-2.5">
                <div className="flex items-end gap-2">
                  <span aria-hidden className="h-8 w-8 shrink-0 rounded-full shadow-[0_4px_10px_-4px_rgb(70_12_18/0.5)]">
                    <Mascot mood="idle" still />
                  </span>
                  <Bubble>
                    <ChatText text={m.text} onNavigate={onNavigate} />
                  </Bubble>
                </div>
                {m.products?.map((p) => <ProductRow key={p.id} product={p} onNavigate={onNavigate} />)}
              </div>
            ),
          )}
          {status && (
            <p className="ml-10 flex items-center gap-2 justify-self-start rounded-3xl rounded-bl-md ios-bubble px-4 py-2.5 text-[0.85rem]">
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
        className="ios-bar sticky bottom-0 z-10 shrink-0 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        {locked && (
          <div role="status" className="ios-tile grid gap-3 rounded-[1.5rem] p-4 text-center">
            <div className="grid gap-1">
              <p className="text-[0.98rem] font-semibold">Sign in to keep chatting</p>
              <p className="text-[0.86rem] leading-snug">You’ve used your {GUEST_QUESTIONS} free questions for today. Sign in and carry on from here.</p>
            </div>
            <div className="flex gap-2">
              <Link href={`/login?next=${encodeURIComponent(pathname)}`} onClick={goSignIn} className="grid h-11 flex-1 place-items-center rounded-full bg-gradient-to-b from-[#C22A3C] to-accent text-[0.9rem] font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.4)]">
                Sign in
              </Link>
              <Link href={`/register?next=${encodeURIComponent(pathname)}`} onClick={goSignIn} className="grid h-11 flex-1 place-items-center rounded-full bg-white/70 text-[0.9rem] font-medium hover:bg-white">
                Create account
              </Link>
            </div>
          </div>
        )}
        {ai && !user && left !== null && left > 0 && left <= 2 && !empty && (
          <p role="status" className="mb-2 px-1 text-center text-[0.8rem]">
            {left === 1 ? '1 free question left today' : `${left} free questions left today`}
          </p>
        )}
        {showField && voice.supported && (voice.listening || voice.error || empty) && (
          <div className="mb-2.5 flex min-h-9 items-center justify-between gap-3 px-1">
            <p role="status" className="text-[0.84rem]">
              {voice.error ?? (!voice.listening ? 'Voice typing' : voice.lang === 'ta-IN' ? 'கேட்கிறேன்… பேசுங்கள்' : 'Listening… speak now')}
            </p>
            <div role="group" aria-label="Voice language" className="flex shrink-0 rounded-full bg-ink/10 p-[3px]">
              {VOICE_LANGS.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  lang={l.code}
                  aria-pressed={voice.lang === l.code}
                  onClick={() => voice.setLang(l.code)}
                  className={`min-h-8 rounded-full px-3.5 text-[0.8rem] font-medium transition-[background-color,box-shadow] duration-300 ${voice.lang === l.code ? 'bg-white text-accent shadow-[0_2px_6px_rgb(0_0_0/0.18)]' : 'text-ink'}`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>
        )}
        {showField && <div className={`flex items-end gap-1.5 ios-field rounded-[1.75rem] p-1.5 pl-4 ${locked ? 'mt-2.5' : ''}`}>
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
            placeholder={ai ? 'Ask about furniture or delivery' : 'Try “teak bed” or your pincode'}
            aria-label="Your message"
            className="field-sizing-content max-h-28 min-h-10 min-w-0 flex-1 resize-none bg-transparent py-2 text-base outline-none placeholder:text-ink-soft"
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
              className={`grid h-10 w-10 shrink-0 place-items-center rounded-full transition-colors disabled:text-muted ${voice.listening ? 'bg-accent-soft text-accent' : 'hover:bg-ink/10'}`}
            >
              {voice.listening ? <Square className="h-4 w-4 animate-pulse fill-current motion-reduce:animate-none" /> : <Mic className="h-5 w-5" strokeWidth={1.7} />}
            </button>
          )}
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label="Send"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#C22A3C] to-accent text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.4)] transition-[scale,opacity] active:scale-90 disabled:from-ink/35 disabled:to-ink/35"
          >
            <ArrowUp className="h-5 w-5" strokeWidth={2} />
          </button>
        </div>}
        <p className="mt-2 px-2 text-center text-[0.72rem] leading-snug">
          {ai && 'AI can make mistakes, so check key details. '}
          Chats are saved for up to 90 days{user ? ' in your account and' : ''} to improve our help. Don’t share card, OTP or password details. <Link href="/policies/privacy" onClick={onNavigate} className="underline underline-offset-2">Privacy</Link>
        </p>
      </form>
    </div>
    </div>
  );
}

/** The first letter of a name, whole even in Tamil, where a letter can be several characters. */
function firstLetter(name?: string | null) {
  const n = name?.trim();
  if (!n) return null;
  const first = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter().segment(n)[Symbol.iterator]().next().value?.segment : [...n][0];
  return (first ?? n[0]).toUpperCase();
}

function Bubble({ children }: { children: React.ReactNode }) {
  return <div className="mr-6 min-w-0 break-words rounded-3xl rounded-bl-md ios-bubble px-4 py-3 text-[0.93rem] leading-relaxed">{children}</div>;
}

function ProductRow({ product: p, onNavigate }: { product: ProductCard; onNavigate: () => void }) {
  return (
    <Link href={`/products/${p.slug}`} onClick={onNavigate} className="group ml-10 mr-6 flex items-center gap-3 overflow-hidden rounded-[1.35rem] ios-bubble pr-4 transition-[scale] duration-300 active:scale-[0.98]">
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
