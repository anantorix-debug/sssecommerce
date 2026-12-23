'use client';

import clsx from 'clsx';
import { X } from 'lucide-react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSaved } from '../providers';
import { Mascot } from './Mascot';

// The window's code loads only when someone opens it.
const ChatPanel = dynamic(() => import('./ChatPanel').then((m) => m.ChatPanel), { ssr: false });

const HINTS = [
  { text: 'Need help choosing?', lang: 'en' },
  { text: 'தமிழில் பேசலாம்!', lang: 'ta' },
  { text: 'Check delivery to your pincode', lang: 'en' },
];
const HINT_KEY = 'sss-chat-hint-closed';

export function ChatLauncher() {
  const pathname = usePathname();
  const { compare } = useSaved();
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState(false);
  const { hint, dismiss } = useHint(open);
  const button = useRef<HTMLButtonElement>(null);
  const show = () => {
    setHover(false);
    setOpen(true);
  };
  const close = useCallback(() => setOpen(false), []);
  // Closing puts keyboard users back on the button they came from.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) button.current?.focus({ preventScroll: true });
    wasOpen.current = open;
  }, [open]);

  if (pathname.startsWith('/checkout')) return null; // nothing should compete with paying
  // Stay clear of the product page's buy bar and the compare bar.
  const raised = pathname.startsWith('/products/') || compare.length > 0;

  if (open) return <ChatPanel onClose={close} />;
  return (
    <div
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      className={clsx(
        'pointer-events-none fixed right-4 z-[45] flex items-center gap-2 lg:right-6 lg:gap-3 [&>*]:pointer-events-auto',
        raised ? 'bottom-24' : 'bottom-[max(1rem,env(safe-area-inset-bottom))] lg:bottom-6',
      )}
    >
      {hint !== null && (
        <div className="chat-hint flex items-center rounded-full bg-white py-1 pl-4 pr-1 text-[0.86rem] font-medium shadow-[0_12px_30px_-10px_rgb(90_12_20/0.45)]">
          {/* The round button says the same thing to screen readers and the keyboard. */}
          <button onClick={show} tabIndex={-1} aria-hidden className="min-h-9">
            <span key={hint} lang={HINTS[hint].lang} className="block animate-[fade-in_.4s_ease] motion-reduce:animate-none">{HINTS[hint].text}</span>
          </button>
          <button onClick={dismiss} aria-label="Hide chat message" className="ml-1 grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-accent-soft hover:text-accent">
            <X className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        </div>
      )}
      <button
        ref={button}
        onClick={show}
        aria-haspopup="dialog"
        aria-label="Chat with us"
        className="group h-16 w-16 shrink-0 rounded-full lg:h-[5.25rem] lg:w-[5.25rem]"
      >
        <span className="jelly block h-full w-full">
          <Mascot mood={hover ? 'happy' : 'idle'} />
        </span>
      </button>
    </div>
  );
}

/**
 * The floating words beside the character: they take turns for as long as the chat is closed, and come back after it.
 * On phones they rest between rounds, so they don't cover the page all the time. The cross hides them for the visit.
 */
function useHint(chatOpen: boolean) {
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
  }, [chatOpen, closed]);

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
