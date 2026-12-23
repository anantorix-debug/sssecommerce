import Link from 'next/link';
import { Fragment, type ReactNode } from 'react';

const TOKEN = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
// Only this site's own pages, phone and email become links; anything else stays plain text.
const LOCAL = /^\/(?![/\\])/;
const CONTACT = /^(tel:\+?[\d-]+|mailto:[^\s?]+)$/;

function inline(text: string, onNavigate: () => void): ReactNode[] {
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(TOKEN)) {
    if (m.index > at) out.push(text.slice(at, m.index));
    const [whole, bold, label, href] = m;
    const cls = 'font-medium text-accent underline underline-offset-2 hover:text-accent-strong';
    if (bold) out.push(<strong key={m.index} className="font-semibold">{inline(bold, onNavigate)}</strong>);
    else if (LOCAL.test(href)) out.push(<Link key={m.index} href={href} onClick={onNavigate} className={cls}>{label}</Link>);
    else if (CONTACT.test(href)) out.push(<a key={m.index} href={href} className={cls}>{label}</a>);
    else out.push(label);
    at = m.index + whole.length;
  }
  // A link still being typed out ("[Teak bed](/prod") stays hidden until it is complete.
  out.push(text.slice(at).replace(/\[[^\]]*(\]\([^)]*)?$/, ''));
  return out;
}

/** Paragraphs, "- " lists, bold and links: the small set of formatting chat answers use. Never renders HTML. */
export function ChatText({ text, onNavigate }: { text: string; onNavigate: () => void }) {
  const blocks: { list: boolean; lines: string[] }[] = [];
  for (const line of text.split('\n')) {
    const item = /^\s*[-*•]\s+(.*)/.exec(line);
    const last = blocks[blocks.length - 1];
    if (!line.trim()) blocks.push({ list: false, lines: [] });
    else if (last && last.lines.length && last.list === Boolean(item)) last.lines.push(item ? item[1] : line);
    else blocks.push({ list: Boolean(item), lines: [item ? item[1] : line] });
  }
  return (
    <div className="grid gap-2">
      {blocks.filter((b) => b.lines.length).map((b, i) =>
        b.list ? (
          <ul key={i} className="grid list-disc gap-1 pl-5 marker:text-brass">
            {b.lines.map((l, j) => <li key={j}>{inline(l, onNavigate)}</li>)}
          </ul>
        ) : (
          <p key={i}>
            {b.lines.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{inline(l, onNavigate)}</Fragment>)}
          </p>
        ),
      )}
    </div>
  );
}
