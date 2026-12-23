import { Body, Controller, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { z } from 'zod';
import { AppError } from '../common/errors';
import { RateLimit, RateLimitGuard, RateLimitService } from '../common/rate-limit';
import { AppRequest } from '../common/request';
import { zv } from '../common/zod';
import { ChatEvent, ChatService, ChatTurn } from './chat.service';

const chatBody = z.object({
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().trim().min(1).max(6000) }))
    .min(1)
    .max(24)
    .refine((m) => m[0].role === 'user' && m[m.length - 1].role === 'user', 'A chat starts and ends with the shopper.')
    .refine((m) => m.every((t) => t.role === 'assistant' || t.text.length <= 600), 'Please keep messages under 600 characters.'),
});

@Controller('store/chat')
@UseGuards(RateLimitGuard)
export class ChatController {
  constructor(
    private readonly chat: ChatService,
    private readonly limits: RateLimitService,
  ) {}

  /** Streams the answer as JSON lines. Nothing is stored: the browser sends the conversation each time. */
  @Post()
  @RateLimit('chat')
  async send(@Body(zv(chatBody)) body: { messages: ChatTurn[] }, @Req() req: AppRequest, @Res() res: Response) {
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
    await this.chat.reply(body.messages, (e: ChatEvent) => { if (!res.writableEnded && !abort.signal.aborted) res.write(`${JSON.stringify(e)}\n`); }, abort.signal);
    res.end();
  }
}
