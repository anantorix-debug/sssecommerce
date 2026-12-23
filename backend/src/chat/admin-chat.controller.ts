import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { Perm, StaffGuard } from '../auth/guards';
import { AuditService } from '../common/audit.service';
import { RateLimit, RateLimitGuard } from '../common/rate-limit';
import { AppRequest, clientIp } from '../common/request';
import { zv } from '../common/zod';
import { AnswerInput, ChatLogService } from './chat-log.service';

const id = z.uuid();
const paging = z.object({ q: z.string().trim().max(100).optional().transform((v) => v || undefined), page: z.coerce.number().int().min(1).max(10_000).default(1) });
const answerBody = z.object({
  question: z.string().trim().min(3, 'Write the question.').max(300),
  phrases: z.array(z.string().trim().min(2).max(300)).max(20).default([]),
  answer: z.string().trim().min(2, 'Write the answer.').max(1500),
  active: z.boolean().default(true),
  exchangeId: id.optional(),
});
type AnswerBody = AnswerInput & { exchangeId?: string };

/** Staff read shop chats and teach the chat better answers. */
@Controller('admin/chats')
@UseGuards(StaffGuard, RateLimitGuard)
@RateLimit('admin', 'staff')
@Perm('chat.manage')
export class AdminChatController {
  constructor(
    private readonly chats: ChatLogService,
    private readonly audit: AuditService,
  ) {}

  @Get('summary')
  summary() {
    return this.chats.summary();
  }

  @Get()
  list(@Query(zv(paging)) q: { q?: string; page: number }) {
    return this.chats.sessions(q.q, q.page, 25);
  }

  @Get('to-answer')
  toAnswer(@Query(zv(paging)) q: { page: number }) {
    return this.chats.toAnswer(q.page, 25);
  }

  @Post('questions/:id/review')
  @HttpCode(204)
  async review(@Param('id', zv(id)) exchangeId: string, @Body(zv(z.object({ reviewed: z.boolean() }))) body: { reviewed: boolean }) {
    await this.chats.review(exchangeId, body.reviewed);
  }

  @Get('answers')
  answers() {
    return this.chats.answers();
  }

  @Post('answers')
  async create(@Req() req: AppRequest, @Body(zv(answerBody)) { exchangeId, ...input }: AnswerBody) {
    const result = await this.chats.saveAnswer(null, input, req.staff!.email, exchangeId);
    await this.audit.log({ staff: req.staff, action: 'chatAnswer.create', entityType: 'ChatAnswer', entityId: result.answer.id, after: input, ip: clientIp(req) });
    return result;
  }

  @Patch('answers/:id')
  async update(@Req() req: AppRequest, @Param('id', zv(id)) answerId: string, @Body(zv(answerBody)) { exchangeId, ...input }: AnswerBody) {
    const result = await this.chats.saveAnswer(answerId, input, req.staff!.email, exchangeId);
    await this.audit.log({ staff: req.staff, action: 'chatAnswer.update', entityType: 'ChatAnswer', entityId: answerId, after: input, ip: clientIp(req) });
    return result;
  }

  @Delete('answers/:id')
  @HttpCode(204)
  async remove(@Req() req: AppRequest, @Param('id', zv(id)) answerId: string) {
    await this.chats.deleteAnswer(answerId);
    await this.audit.log({ staff: req.staff, action: 'chatAnswer.delete', entityType: 'ChatAnswer', entityId: answerId, ip: clientIp(req) });
  }

  // After the fixed paths above, so "answers" is never read as a chat id.
  @Get(':id')
  chat(@Param('id', zv(id)) chatId: string) {
    return this.chats.session(chatId);
  }

  @Delete(':id')
  @HttpCode(204)
  async removeChat(@Req() req: AppRequest, @Param('id', zv(id)) chatId: string) {
    await this.chats.deleteSession(chatId);
    await this.audit.log({ staff: req.staff, action: 'chat.delete', entityType: 'ChatSession', entityId: chatId, ip: clientIp(req) });
  }
}
