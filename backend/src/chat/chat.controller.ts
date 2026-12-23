import { Body, Controller, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { z } from 'zod';
import { AppError } from '../common/errors';
import { RateLimit, RateLimitGuard, RateLimitService } from '../common/rate-limit';
import { AppRequest } from '../common/request';
import { zv } from '../common/zod';
import { ChatLogService } from './chat-log.service';
import { ChatEvent, ChatService, ChatTurn } from './chat.service';

const chatBody = z.object({
  chatId: z.uuid(),
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().trim().min(1).max(6000) }))
    .min(1)
    .max(24)
    .refine((m) => m[0].role === 'user' && m[m.length - 1].role === 'user', 'A chat starts and ends with the shopper.')
    .refine((m) => m.every((t) => t.role === 'assistant' || t.text.length <= 600), 'Please keep messages under 600 characters.'),
});

// The guided chat runs in the browser, so its answers are reported back for staff to read.
const guidedBody = z.object({
  chatId: z.uuid(),
  question: z.string().trim().min(1).max(600),
  answer: z.string().trim().min(1).max(4000),
  unanswered: z.boolean().default(false),
});
const taughtBody = z.object({ chatId: z.uuid(), question: z.string().trim().min(1).max(600) });

@Controller('store/chat')
@UseGuards(RateLimitGuard)
export class ChatController {
  constructor(
    private readonly chat: ChatService,
    private readonly log: ChatLogService,
    private readonly limits: RateLimitService,
  ) {}

  /** Guided chat: an answer staff taught for this question, if there is one. */
  @Post('taught')
  @HttpCode(200)
  @RateLimit('chatGuided')
  async taught(@Body(zv(taughtBody)) body: { chatId: string; question: string }) {
    const hit = await this.log.match(body.question);
    if (!hit) return { answer: null };
    await this.log.record(body.chatId, { question: body.question, answer: hit.answer, source: 'TAUGHT', taughtAnswerId: hit.id });
    return { answer: hit.answer };
  }

  @Post('guided')
  @HttpCode(204)
  @RateLimit('chatGuided')
  async guided(@Body(zv(guidedBody)) { chatId, ...exchange }: { chatId: string; question: string; answer: string; unanswered: boolean }) {
    await this.log.record(chatId, { ...exchange, source: 'GUIDED' });
  }

  /** Streams the answer as JSON lines. The browser sends the conversation each time; each answer is saved for staff. */
  @Post()
  @RateLimit('chat')
  async send(@Body(zv(chatBody)) body: { chatId: string; messages: ChatTurn[] }, @Req() req: AppRequest, @Res() res: Response) {
    if (!this.chat.enabled) throw new AppError(503, 'CHAT_UNAVAILABLE', 'The assistant is not available right now.');
    // A ceiling for the whole shop, so a burst of traffic can't run up the AI bill.
    await this.limits.hit('chatDaily', 'all');

    const abort = new AbortController();
    res.on('close', () => abort.abort());
    res.status(200);
    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store, no-transform');
    res.setHeader('X-Accel-Buffering', 'no'); // Nginx passes each line on at once
    res.flushHeaders();
    await this.chat.reply(body.chatId, body.messages, (e: ChatEvent) => { if (!res.writableEnded && !abort.signal.aborted) res.write(`${JSON.stringify(e)}\n`); }, abort.signal);
    res.end();
  }
}
