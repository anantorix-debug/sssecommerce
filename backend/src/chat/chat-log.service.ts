import { Injectable } from '@nestjs/common';
import { ChatSource, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { notFound } from '../common/errors';
import { SettingsService } from '../common/settings.service';
import { PrismaService } from '../prisma/prisma.service';
import { bestMatch, maskPersonal } from './chat-text';

export const CHAT_RETENTION_DAYS = 90;
const CACHE_TTL = 60_000;
/** Taught answers sent to the AI with every question, so this caps their share of the cost. */
const PROMPT_ANSWERS = 150;

/** What staff see of the customer: a name, never an email, phone or account id. Null means a guest, or no name on the account. */
const customerName = (user: { name: string | null } | null) => user?.name?.trim() || null;

export interface AnswerInput {
  question: string;
  phrases: string[];
  answer: string;
  active: boolean;
}

/** Keeps shop chats for staff to read, and the answers staff teach the chat. */
@Injectable()
export class ChatLogService {
  private cache: { at: number; rows: { id: string; question: string; phrases: string[]; answer: string }[] } | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  /** Hides shoppers' personal details but keeps the shop's own phone and email readable. */
  async mask(text: string) {
    const store = await this.settings.get('store');
    return maskPersonal(text, [store.phone, store.email]);
  }

  async record(chatId: string, userId: string | undefined, e: { question: string; answer: string; source: ChatSource; unanswered?: boolean; taughtAnswerId?: string }) {
    const [question, answer] = await Promise.all([this.mask(e.question), this.mask(e.answer)]);
    const existing = await this.prisma.chatSession.findUnique({ where: { id: chatId }, select: { userId: true } });
    // Never add to a chat that belongs to another account (a shared computer, or a guessed id).
    const id = existing?.userId && existing.userId !== userId ? randomUUID() : chatId;
    await this.prisma.$transaction([
      this.prisma.chatSession.createMany({ data: { id, userId }, skipDuplicates: true }),
      // A chat started before signing in joins the account.
      this.prisma.chatSession.update({ where: { id }, data: { lastAt: new Date(), ...(userId ? { userId } : {}) } }),
      this.prisma.chatExchange.create({
        data: { sessionId: id, question, answer, source: e.source, unanswered: e.unanswered ?? false, taughtAnswerId: e.taughtAnswerId },
      }),
    ]);
  }

  /** Active taught answers, newest first. */
  async taught() {
    if (this.cache && Date.now() - this.cache.at < CACHE_TTL) return this.cache.rows;
    const rows = await this.prisma.chatAnswer.findMany({
      where: { active: true },
      orderBy: { updatedAt: 'desc' },
      take: PROMPT_ANSWERS,
      select: { id: true, question: true, phrases: true, answer: true },
    });
    this.cache = { at: Date.now(), rows };
    return rows;
  }

  async match(text: string) {
    return bestMatch(text, await this.taught());
  }

  // ── The customer's own chats ──
  async mine(userId: string) {
    const rows = await this.prisma.chatSession.findMany({
      where: { userId, exchanges: { some: {} } },
      orderBy: { lastAt: 'desc' },
      take: 30,
      select: { id: true, lastAt: true, exchanges: { orderBy: { createdAt: 'asc' }, take: 1, select: { question: true } } },
    });
    return rows.map((r) => ({ id: r.id, lastAt: r.lastAt, title: r.exchanges[0].question.slice(0, 120) }));
  }

  async mineOne(userId: string, id: string) {
    const row = await this.prisma.chatSession.findFirst({
      where: { id, userId },
      select: { id: true, exchanges: { orderBy: { createdAt: 'desc' }, take: 30, select: { id: true, question: true, answer: true, source: true } } },
    });
    if (!row) throw notFound('Chat');
    return { id: row.id, exchanges: row.exchanges.reverse() };
  }

  async deleteMine(userId: string, id: string) {
    await this.prisma.chatSession.deleteMany({ where: { id, userId } });
  }

  // ── Admin ──
  async summary() {
    const since = new Date(Date.now() - 7 * 86_400_000);
    const [chats, questions, toAnswer, answers] = await Promise.all([
      this.prisma.chatSession.count({ where: { lastAt: { gte: since } } }),
      this.prisma.chatExchange.count({ where: { createdAt: { gte: since } } }),
      this.prisma.chatExchange.count({ where: { unanswered: true, reviewedAt: null } }),
      this.prisma.chatAnswer.count({ where: { active: true } }),
    ]);
    return { chats, questions, toAnswer, answers, retentionDays: CHAT_RETENTION_DAYS };
  }

  async sessions(q: string | undefined, page: number, pageSize: number) {
    const where: Prisma.ChatSessionWhereInput = q
      ? {
          OR: [
            { exchanges: { some: { OR: [{ question: { contains: q, mode: 'insensitive' } }, { answer: { contains: q, mode: 'insensitive' } }] } } },
            { user: { name: { contains: q, mode: 'insensitive' } } },
          ],
        }
      : {};
    const [total, rows] = await Promise.all([
      this.prisma.chatSession.count({ where }),
      this.prisma.chatSession.findMany({
        where,
        orderBy: { lastAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          user: { select: { name: true } },
          _count: { select: { exchanges: true } },
          exchanges: { orderBy: { createdAt: 'desc' }, take: 1, select: { question: true, source: true } },
        },
      }),
    ]);
    const open = await this.prisma.chatExchange.groupBy({
      by: ['sessionId'],
      where: { sessionId: { in: rows.map((r) => r.id) }, unanswered: true, reviewedAt: null },
      _count: true,
    });
    const openBy = new Map(open.map((o) => [o.sessionId, o._count]));
    return {
      total,
      pageCount: Math.max(1, Math.ceil(total / pageSize)),
      items: rows.map((r) => ({ id: r.id, customer: customerName(r.user), createdAt: r.createdAt, lastAt: r.lastAt, questions: r._count.exchanges, lastQuestion: r.exchanges[0]?.question ?? '', toAnswer: openBy.get(r.id) ?? 0 })),
    };
  }

  async session(id: string) {
    const row = await this.prisma.chatSession.findUnique({ where: { id }, select: { id: true, createdAt: true, user: { select: { name: true } }, exchanges: { orderBy: { createdAt: 'asc' } } } });
    if (!row) throw notFound('Chat');
    const { user, ...chat } = row;
    return { ...chat, customer: customerName(user) };
  }

  async deleteSession(id: string) {
    await this.prisma.chatSession.deleteMany({ where: { id } });
  }

  async toAnswer(page: number, pageSize: number) {
    const where = { unanswered: true, reviewedAt: null };
    const [total, items] = await Promise.all([
      this.prisma.chatExchange.count({ where }),
      this.prisma.chatExchange.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize, include: { session: { select: { user: { select: { name: true } } } } } }),
    ]);
    return { total, pageCount: Math.max(1, Math.ceil(total / pageSize)), items: items.map(({ session, ...e }) => ({ ...e, customer: customerName(session.user) })) };
  }

  async review(exchangeId: string, reviewed: boolean) {
    const { count } = await this.prisma.chatExchange.updateMany({ where: { id: exchangeId }, data: { reviewedAt: reviewed ? new Date() : null } });
    if (!count) throw notFound('Question');
  }

  answers() {
    return this.prisma.chatAnswer.findMany({ orderBy: { updatedAt: 'desc' }, take: 500, include: { _count: { select: { exchanges: true } } } });
  }

  /** Saves a taught answer and clears the waiting questions it now covers, including the one it was written for. */
  async saveAnswer(id: string | null, input: AnswerInput, email: string, exchangeId?: string) {
    const data = { ...input, updatedByEmail: email };
    if (id && !(await this.prisma.chatAnswer.findUnique({ where: { id }, select: { id: true } }))) throw notFound('Answer');
    const saved = id ? await this.prisma.chatAnswer.update({ where: { id }, data }) : await this.prisma.chatAnswer.create({ data });
    this.cache = null;

    const covered = exchangeId ? [exchangeId] : [];
    if (saved.active) {
      const waiting = await this.prisma.chatExchange.findMany({ where: { unanswered: true, reviewedAt: null }, orderBy: { createdAt: 'desc' }, take: 1000, select: { id: true, question: true } });
      covered.push(...waiting.filter((w) => bestMatch(w.question, [saved])).map((w) => w.id));
    }
    const { count } = await this.prisma.chatExchange.updateMany({ where: { id: { in: covered }, reviewedAt: null }, data: { reviewedAt: new Date() } });
    return { answer: saved, cleared: count };
  }

  async deleteAnswer(id: string) {
    await this.prisma.chatAnswer.deleteMany({ where: { id } });
    this.cache = null;
  }

  /** Called nightly. */
  async purge() {
    const { count } = await this.prisma.chatSession.deleteMany({ where: { lastAt: { lt: new Date(Date.now() - CHAT_RETENTION_DAYS * 86_400_000) } } });
    return count;
  }
}
