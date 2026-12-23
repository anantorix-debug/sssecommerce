'use client';

import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { shortDate } from '@/lib/format';

export interface PastChat {
  id: string;
  lastAt: string;
  title: string;
}

/** A signed-in customer's own chats: open one to read it and carry on. */
export function PastChats({ chats, error, onOpen, onDelete, onBack }: { chats: PastChat[]; error: string | null; onOpen: (id: string) => void; onDelete: (id: string) => void; onBack: () => void }) {
  return (
    <div className="grid content-start gap-3">
      <button onClick={onBack} className="-ml-1 flex min-h-10 items-center gap-1 justify-self-start pr-3 text-[0.9rem] font-medium hover:text-accent">
        <ChevronLeft className="h-5 w-5" strokeWidth={1.8} /> Back
      </button>
      <h3 className="font-[family-name:var(--font-display)] text-[1.45rem] leading-tight">Your past chats</h3>
      {error && <p role="alert" className="text-[0.88rem] text-danger">{error}</p>}
      <ul className="grid gap-2.5">
        {chats.map((c) => (
          <li key={c.id} className="ios-tile flex items-center rounded-[1.35rem] pr-1.5">
            <button onClick={() => onOpen(c.id)} className="group flex min-h-14 min-w-0 flex-1 items-center gap-2 py-2 pl-4 text-left">
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className="truncate text-[0.9rem] font-medium group-hover:text-accent">{c.title}</span>
                <span className="text-[0.78rem]">{shortDate(c.lastAt)}</span>
              </span>
              <ChevronRight aria-hidden className="h-4 w-4 shrink-0" strokeWidth={1.8} />
            </button>
            <button onClick={() => onDelete(c.id)} aria-label={`Delete chat: ${c.title}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-ink/10 hover:text-accent">
              <Trash2 className="h-4 w-4" strokeWidth={1.7} />
            </button>
          </li>
        ))}
      </ul>
      {!chats.length && <p className="text-[0.92rem]">No past chats.</p>}
    </div>
  );
}
