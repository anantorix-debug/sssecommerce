'use client';

import clsx from 'clsx';
import { X } from 'lucide-react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSaved, useSession } from '../providers';
import { Mascot } from './Mascot';
import { smileSound } from './smile';

// The window's code loads only when someone opens it.
const loadPanel = () => import('./ChatPanel').then((m) => m.ChatPanel);
const ChatPanel = dynamic(loadPanel, { ssr: false });
/** Matches chat-close in globals.css. */
const CLOSE_MS = 280;

/** Set when a guest leaves the chat to sign in, so it opens again when they are back. */
const RESUME_KEY = 'sss-chat-resume';

const HINTS = [
  { text: 'Hi, I’m Zuzu!', lang: 'en' },
  { text: 'Need help choosing?', lang: 'en' },
  { text: 'தமிழில் பேசலாம்!', lang: 'ta' },
  { text: 'Check delivery to your pincode', lang: 'en' },
];
const HINT_KEY = 'sss-chat-hint-closed';

/** Zuzu arrives once the page has loaded and settled: her moving artwork should never slow the first view. */
export function ChatLauncher() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const soon = () => {
      t = setTimeout(() => setReady(true), 1800);
    };
    if (document.readyState === 'complete') soon();
    else window.addEventListener('load', soon, { once: true });
    return () => {
      clearTimeout(t);
      window.removeEventListener('load', soon);
    };
  }, []);
  return ready ? <Launcher /> : null;
}

function Launcher() {
  const pathname = usePathname();
  const { compare } = useSaved();
  const [phase, setPhase] = useState<'closed' | 'open' | 'closing'>('closed');
  const open = phase === 'open';
  const [hover, setHover] = useState(false);
  const onCart = pathname === '/cart'; // the words would sit on the checkout button
  const quiet = onCart || pathname === '/login' || pathname === '/register'; // pages with a button to press where she floats
  const { hint, dismiss } = useHint(phase !== 'closed', /^\/(products|account|track)(\/|$)/.test(pathname));
  const { user } = useSession();
  useEffect(() => {
    if (!user) return;
    try {
      if (!sessionStorage.getItem(RESUME_KEY)) return;
      sessionStorage.removeItem(RESUME_KEY);
      setPhase('open');
    } catch {
      /* private mode: they can open it themselves */
    }
  }, [user]);
  const button = useRef<HTMLButtonElement>(null);
  const show = () => {
    setHover(false);
    setPhase('open');
  };
  const close = useCallback(() => setPhase((p) => (p === 'open' ? 'closing' : p)), []);
  // The window glides back into the character, then goes.
  useEffect(() => {
    if (phase !== 'closing') return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = setTimeout(() => setPhase('closed'), still ? 0 : CLOSE_MS);
    return () => clearTimeout(t);
  }, [phase]);
  // Closing puts keyboard users back on the button they came from.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) button.current?.focus({ preventScroll: true });
    wasOpen.current = open;
  }, [open]);

  if (pathname.startsWith('/checkout')) return null; // nothing should compete with paying
  // Stay clear of the product page's buy bar and the compare bar.
  const raised = pathname.startsWith('/products/') || compare.length > 0;

  return (
    <>
    {phase !== 'closed' && <ChatPanel onClose={close} closing={phase === 'closing'} raised={raised} />}
    <aside
      aria-label="Shopping assistant"
      onPointerEnter={() => {
        setHover(true);
        if (!open) smileSound(20_000);
        void loadPanel(); // so the first open is instant
      }}
      onPointerLeave={() => setHover(false)}
      className={clsx(
        'pointer-events-none fixed right-4 z-[45] flex gap-2 lg:gap-3 [&>*]:pointer-events-auto',
        quiet ? 'flex-col items-end lg:right-0.5 min-[100rem]:right-6' : 'items-center lg:right-6', // by the buttons to press she stays in the page margin: small until the margin fits her
        raised ? 'bottom-24' : onCart ? 'bottom-24 lg:bottom-6' : 'bottom-[max(1rem,env(safe-area-inset-bottom))] lg:bottom-6',
      )}
    >
      {hint !== null && (
        <div className={clsx('chat-hint items-center ios-hint rounded-full py-1 pl-4 pr-1 text-[0.86rem] font-medium', quiet ? 'hidden max-w-[13.5rem] leading-snug min-[118rem]:flex' : 'flex')}> {/* there, above her and only when the margin is wide enough */}
          {/* The round button says the same thing to screen readers and the keyboard. */}
          <button onClick={show} tabIndex={-1} aria-hidden className="min-h-9">
            <span key={hint} lang={HINTS[hint].lang} className="block animate-[fade-in_.4s_ease] motion-reduce:animate-none">{HINTS[hint].text}</span>
          </button>
          <button onClick={dismiss} aria-label="Hide chat message" className="ml-1 grid h-9 w-9 place-items-center rounded-full hover:bg-ink/10">
            <X className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        </div>
      )}
      <button
        ref={button}
        onClick={open ? close : show}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Chat with Zuzu, our AI shopping assistant"
        className={clsx('chat-launcher group h-16 w-16 shrink-0 rounded-full', quiet ? 'lg:h-11 lg:w-11 min-[100rem]:h-[5.25rem] min-[100rem]:w-[5.25rem]' : 'lg:h-[5.25rem] lg:w-[5.25rem]', open && 'max-sm:invisible')}
      >
        <span className="jelly block h-full w-full">
          <Mascot mood={hover ? 'happy' : 'idle'} />
        </span>
      </button>
    </aside>
    </>
  );
}

/**
 * The floating words beside the character: they take turns for as long as the chat is closed, and come back after it.
 * On phones they rest between rounds, so they don't cover the page all the time. The cross hides them for the visit.
 */
function useHint(chatOpen: boolean, quietOnPhone: boolean) {
  const [hint, setHint] = useState<number | null>(null);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    if (chatOpen || closed) return;
    try {
      if (sessionStorage.getItem(HINT_KEY)) return;
    } catch {
      /* private mode: show them anyway */
    }
    const phone = window.innerWidth < 640;
    if (phone && quietOnPhone) return; // they would cover prices, buy buttons or order details
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let timer: ReturnType<typeof setTimeout>;
    const step = (i: number) => {
      setHint(i);
      if (still && !phone) return; // one message, no changing
      const last = still || i === HINTS.length - 1;
      timer = setTimeout(() => {
        if (!last) step(i + 1);
        else if (!phone) step(0);
        else {
          setHint(null);
          timer = setTimeout(() => step(0), 15_000);
        }
      }, 4000);
    };
    timer = setTimeout(() => step(0), 1500);
    return () => {
      clearTimeout(timer);
      setHint(null);
    };
  }, [chatOpen, closed, quietOnPhone]);

  const dismiss = useCallback(() => {
    setClosed(true);
    try {
      sessionStorage.setItem(HINT_KEY, '1');
    } catch {
      /* fine: they return on the next page load */
    }
  }, []);

  return { hint, dismiss };
}
