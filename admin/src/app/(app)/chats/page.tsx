'use client';

import clsx from 'clsx';
import { GraduationCap, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Card, Empty, ErrorBox, FilterTabs, Input, Loading, Modal, PageHeader, Pager, Stat, Table, Textarea, Toggle, useToast } from '@/components/ui';
import { api, dateTime, message, useApi } from '@/lib/api';

interface Summary { chats: number; questions: number; toAnswer: number; answers: number; retentionDays: number }
interface Exchange { id: string; sessionId: string; question: string; answer: string; source: 'AI' | 'GUIDED' | 'TAUGHT'; unanswered: boolean; reviewedAt: string | null; taughtAnswerId: string | null; createdAt: string }
interface Paged<T> { total: number; pageCount: number; items: T[] }
interface ChatRow { id: string; customer: string | null; lastAt: string; questions: number; lastQuestion: string; toAnswer: number }
/** Chat text as shoppers read it: no ** marks, and links by their words. */
const plain = (t: string) => t.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\[([^\]]+)\]\((?:\/|https?:)[^)]*\)/g, '$1');

/** The customer's name when they were signed in and have one. */
const who = (c: { customer: string | null }) => c.customer ?? 'Guest';

interface Chat { id: string; customer: string | null; createdAt: string; exchanges: Exchange[] }
interface Answer { id: string; question: string; phrases: string[]; answer: string; active: boolean; updatedByEmail: string; updatedAt: string; _count: { exchanges: number } }
/** What the teaching form starts with: a new answer, one written for a shopper's question, or an existing one. */
interface Draft { id?: string; exchangeId?: string; question: string; phrases: string[]; answer: string; active: boolean; asked?: string; replied?: string }

const SOURCE = { AI: { label: 'AI', tone: 'info' }, GUIDED: { label: 'Guided', tone: 'neutral' }, TAUGHT: { label: 'Taught answer', tone: 'success' } } as const;
const blank: Draft = { question: '', phrases: [], answer: '', active: true };
/** Chats keep arriving while this page is open. */
const REFRESH = 20_000;

function useLive(reload: () => void) {
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === 'visible' && reload(), REFRESH);
    return () => clearInterval(t);
  }, [reload]);
}

export default function ChatsPage() {
  const [tab, setTab] = useState('to-answer');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [chat, setChat] = useState<string | null>(null);
  const [version, setVersion] = useState(0); // bumps after a change, so every list reloads
  const summary = useApi<Summary>('/chats/summary');
  const { reload } = summary;
  useLive(reload);
  const changed = useCallback(() => {
    setVersion((v) => v + 1);
    void reload();
  }, [reload]);
  const closeChat = useCallback(() => setChat(null), []);
  const closeDraft = useCallback(() => setDraft(null), []);
  const teach = (e: Exchange) => {
    setChat(null);
    setDraft({ exchangeId: e.id, question: e.question.replace(/[^.?!\n]*\[[a-z ]+ hidden\][.?!]?/gi, '').trim().slice(0, 300) || e.question.slice(0, 300), phrases: [], answer: e.unanswered ? '' : e.answer.slice(0, 1500), active: true, asked: e.question, replied: plain(e.answer) });
  };
  const s = summary.data;

  return (
    <>
      <PageHeader
        title="Shop chat"
        description={`What shoppers ask the chatbot. Signed-in customers show by name. Phone numbers, emails and card numbers are hidden, and chats are deleted after ${s?.retentionDays ?? 90} days.`}
        actions={<Button variant="primary" onClick={() => setDraft(blank)}><Plus className="h-4 w-4" /> Teach an answer</Button>}
      />
      <ErrorBox message={summary.error} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Chats, 7 days" value={s?.chats ?? '–'} />
        <Stat label="Questions, 7 days" value={s?.questions ?? '–'} />
        <Stat label="Waiting for an answer" value={s?.toAnswer ?? '–'} />
        <Stat label="Taught answers in use" value={s?.answers ?? '–'} />
      </div>
      <div className="mb-4">
        <FilterTabs value={tab} onChange={setTab} options={[{ value: 'to-answer', label: 'To answer', count: s?.toAnswer }, { value: 'chats', label: 'All chats' }, { value: 'answers', label: 'Taught answers' }]} />
      </div>
      {tab === 'to-answer' && <ToAnswer key={version} onTeach={teach} onOpen={setChat} onChanged={changed} />}
      {tab === 'chats' && <Chats key={version} onOpen={setChat} />}
      {tab === 'answers' && <Answers key={version} onEdit={(a) => setDraft({ id: a.id, question: a.question, phrases: a.phrases, answer: a.answer, active: a.active })} onChanged={changed} />}

      <ChatModal id={chat} onClose={closeChat} onTeach={teach} onChanged={changed} />
      {draft && <TeachModal key={draft.id ?? draft.exchangeId ?? 'new'} draft={draft} onClose={closeDraft} onSaved={changed} />}
    </>
  );
}

function ToAnswer({ onTeach, onOpen, onChanged }: { onTeach: (e: Exchange) => void; onOpen: (id: string) => void; onChanged: () => void }) {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const { data, error, reload } = useApi<Paged<Exchange & { customer: string | null }>>(`/chats/to-answer?page=${page}`);
  useLive(reload);
  if (error) return <ErrorBox message={error} />;
  if (!data) return <Loading />;
  if (!data.items.length) return <Card><Empty title="Nothing waiting" body="Questions the chatbot couldn’t answer appear here, so you can teach it." /></Card>;
  return (
    <div className="grid gap-3">
      {data.items.map((e) => (
        <Card key={e.id}>
          <div className="grid gap-3 md:grid-cols-[1fr_auto]">
            <div className="grid min-w-0 gap-1">
              <p className="break-words text-[0.95rem] font-semibold">{e.question}</p>
              <p className="line-clamp-2 text-[0.82rem] text-muted">Chat replied: {plain(e.answer)}</p>
              <p className="text-[0.74rem] text-muted">{who(e)} · {dateTime(e.createdAt)}</p>
            </div>
            <div className="flex flex-wrap items-start gap-2">
              <Button size="sm" variant="primary" onClick={() => onTeach(e)}><GraduationCap className="h-4 w-4" /> Teach answer</Button>
              <Button size="sm" onClick={() => onOpen(e.sessionId)}>View chat</Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => {
                  try {
                    await api(`/chats/questions/${e.id}/review`, { method: 'POST', json: { reviewed: true } });
                    onChanged();
                  } catch (err) {
                    toast(message(err), 'error');
                  }
                }}
              >
                Dismiss
              </Button>
            </div>
          </div>
        </Card>
      ))}
      <Pager page={page} pageCount={data.pageCount} total={data.total} onPage={setPage} />
    </div>
  );
}

function Chats({ onOpen }: { onOpen: (id: string) => void }) {
  const [q, setQ] = useState('');
  const [query, setQuery] = useState({ q: '', page: 1 });
  useEffect(() => {
    const t = setTimeout(() => setQuery((x) => (x.q === q.trim() ? x : { q: q.trim(), page: 1 })), 300);
    return () => clearTimeout(t);
  }, [q]);
  const { data, error, reload } = useApi<Paged<ChatRow>>(`/chats?page=${query.page}&q=${encodeURIComponent(query.q)}`);
  useLive(reload);
  return (
    <Card padded={false}>
      <div className="relative border-b border-line p-3">
        <Search className="absolute left-6 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search names, questions and answers" aria-label="Search chats" className="[&_input]:pl-9" />
      </div>
      <ErrorBox message={error} />
      {!data ? (
        <Loading />
      ) : (
        <>
          <Table
            rows={data.items}
            onRowClick={(r) => onOpen(r.id)}
            columns={[
              { key: 'c', label: 'Customer', render: (r) => <span className={clsx('whitespace-nowrap', r.customer ? 'font-medium' : 'text-muted')}>{who(r)}</span> },
              { key: 'q', label: 'Last question', className: 'max-w-md', render: (r) => <button onClick={() => onOpen(r.id)} className="line-clamp-2 text-left font-medium hover:text-accent">{r.lastQuestion}</button> },
              { key: 'n', label: 'Questions', render: (r) => <span className="tabular">{r.questions}</span> },
              { key: 's', label: '', render: (r) => (r.toAnswer > 0 ? <Badge tone="warning">{r.toAnswer} to answer</Badge> : null) },
              { key: 'd', label: 'Last message', render: (r) => <span className="whitespace-nowrap text-muted">{dateTime(r.lastAt)}</span> },
            ]}
            empty={<Empty title={query.q ? 'No chats match' : 'No chats yet'} body={query.q ? undefined : 'Chats appear here as soon as shoppers use the chat window.'} />}
          />
          <Pager page={query.page} pageCount={data.pageCount} total={data.total} onPage={(page) => setQuery({ ...query, page })} />
        </>
      )}
    </Card>
  );
}

function ChatModal({ id, onClose, onTeach, onChanged }: { id: string | null; onClose: () => void; onTeach: (e: Exchange) => void; onChanged: () => void }) {
  const toast = useToast();
  const { data, error, reload } = useApi<Chat>(id ? `/chats/${id}` : null);
  useLive(reload);
  const chat = data?.id === id ? data : null;
  return (
    <Modal
      open={Boolean(id)}
      onClose={onClose}
      title={chat ? `${who(chat)} · ${dateTime(chat.createdAt)}` : 'Chat'}
      wide
      footer={
        <Button
          variant="danger"
          size="sm"
          onClick={async () => {
            if (!window.confirm('Delete this whole chat? This can’t be undone.')) return;
            try {
              await api(`/chats/${id}`, { method: 'DELETE' });
              onClose();
              onChanged();
            } catch (err) {
              toast(message(err), 'error');
            }
          }}
        >
          <Trash2 className="h-4 w-4" /> Delete chat
        </Button>
      }
    >
      <ErrorBox message={error} />
      {!chat ? (
        !error && <Loading />
      ) : (
        <div className="grid gap-5">
          {chat.exchanges.map((e) => (
            <div key={e.id} className="grid gap-2">
              <p className="max-w-[85%] justify-self-end whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-accent px-4 py-2.5 text-[0.88rem] text-white">{e.question}</p>
              <div className={clsx('max-w-[85%] justify-self-start rounded-2xl rounded-bl-sm px-4 py-2.5', e.unanswered && !e.reviewedAt ? 'bg-warning/10' : 'bg-canvas')}>
                <p className="whitespace-pre-wrap break-words text-[0.88rem]">{plain(e.answer)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[0.74rem] text-muted">
                <Badge tone={SOURCE[e.source].tone}>{SOURCE[e.source].label}</Badge>
                {e.unanswered && <Badge tone={e.reviewedAt ? 'neutral' : 'warning'}>{e.reviewedAt ? 'Dealt with' : 'Not answered'}</Badge>}
                <span>{dateTime(e.createdAt)}</span>
                <button onClick={() => onTeach(e)} className="font-medium text-accent hover:underline">{e.unanswered ? 'Teach answer' : 'Correct this answer'}</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

function Answers({ onEdit, onChanged }: { onEdit: (a: Answer) => void; onChanged: () => void }) {
  const toast = useToast();
  const { data, error } = useApi<Answer[]>('/chats/answers');
  if (error) return <ErrorBox message={error} />;
  if (!data) return <Loading />;
  return (
    <Card padded={false}>
      <Table
        rows={data}
        columns={[
          {
            key: 'q', label: 'Question and answer', className: 'max-w-xl', render: (a) => (
              <div className="grid gap-0.5">
                <button onClick={() => onEdit(a)} className="text-left font-medium hover:text-accent">{a.question}</button>
                <span className="line-clamp-2 text-[0.8rem] text-muted">{plain(a.answer)}</span>
              </div>
            ),
          },
          { key: 's', label: 'Status', render: (a) => <Badge tone={a.active ? 'success' : 'neutral'}>{a.active ? 'In use' : 'Off'}</Badge> },
          { key: 'u', label: 'Edited', render: (a) => <span className="text-[0.8rem] text-muted">{dateTime(a.updatedAt)}<br />{a.updatedByEmail}</span> },
          {
            key: 'x', label: '', className: 'text-right whitespace-nowrap', render: (a) => (
              <>
                <button onClick={() => onEdit(a)} className="p-2 text-muted hover:text-ink" aria-label={`Edit answer to ${a.question}`}><Pencil className="h-4 w-4" /></button>
                <button
                  onClick={async () => {
                    if (!window.confirm(`Delete the answer to “${a.question}”? The chat will stop using it.`)) return;
                    try {
                      await api(`/chats/answers/${a.id}`, { method: 'DELETE' });
                      onChanged();
                    } catch (err) {
                      toast(message(err), 'error');
                    }
                  }}
                  className="p-2 text-muted hover:text-danger"
                  aria-label={`Delete answer to ${a.question}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            ),
          },
        ]}
        empty={<Empty title="Nothing taught yet" body="Write the answers your shop gives most often. The chat uses them straight away." />}
      />
    </Card>
  );
}

function TeachModal({ draft, onClose, onSaved }: { draft: Draft; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [question, setQuestion] = useState(draft.question);
  const [phrases, setPhrases] = useState(draft.phrases.join('\n'));
  const [answer, setAnswer] = useState(draft.answer);
  const [active, setActive] = useState(draft.active);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      const { cleared } = await api<{ cleared: number }>(draft.id ? `/chats/answers/${draft.id}` : '/chats/answers', {
        method: draft.id ? 'PATCH' : 'POST',
        json: { question, answer, active, phrases: phrases.split('\n').map((p) => p.trim()).filter(Boolean), exchangeId: draft.exchangeId },
      });
      toast(cleared > 1 ? `Saved. It also answers ${cleared - 1} other waiting question${cleared > 2 ? 's' : ''}.` : 'Saved. The chat uses it within a minute.');
      onSaved();
      onClose();
    } catch (err) {
      toast(message(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={draft.id ? 'Edit taught answer' : 'Teach the chat an answer'}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={busy} disabled={question.trim().length < 3 || answer.trim().length < 2} onClick={save}>Save answer</Button>
        </>
      }
    >
      <div className="grid gap-5">
        {draft.asked && (
          <div className="grid gap-1 rounded-lg bg-canvas p-3 text-[0.82rem]">
            <p><span className="text-muted">Shopper asked:</span> {draft.asked}</p>
            <p className="line-clamp-4"><span className="text-muted">Chat replied:</span> {draft.replied}</p>
          </div>
        )}
        <Input label="Question" value={question} maxLength={300} onChange={(e) => setQuestion(e.target.value)} placeholder="Do you offer EMI?" />
        <Textarea label="Other ways people ask it (one per line)" value={phrases} onChange={(e) => setPhrases(e.target.value)} placeholder={'Can I pay monthly?\nEMI இருக்கா?'} hint="Add Tamil and English wordings. More wordings mean better matches when AI is off." />
        <Textarea label="Answer" value={answer} maxLength={1500} onChange={(e) => setAnswer(e.target.value)} className="[&_textarea]:min-h-40" hint="Customers see this. To link a page, write [Contact us](/contact). Don’t include customers’ personal details." />
        <Toggle checked={active} onChange={setActive} label="Use this answer in the chat" />
      </div>
    </Modal>
  );
}
