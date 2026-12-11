import { Injectable, MessageEvent } from '@nestjs/common';
import { EventEmitter } from 'events';
import { fromEvent, map, Observable } from 'rxjs';
import { MailService } from '../../mail/mail.service';
import { PrismaService } from '../../prisma/prisma.service';

export interface NotifyInput {
  userIds: string[];
  type: string;
  title: string;
  body: string;
  linkUrl?: string;
  entityType?: string;
  entityId?: string;
  sendEmail?: boolean;
}

@Injectable()
export class NotificationsService {
  private readonly emitter = new EventEmitter();

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {
    this.emitter.setMaxListeners(0);
  }

  subscribeUser(userId: string): Observable<MessageEvent> {
    return fromEvent(this.emitter, `user:${userId}`).pipe(
      map((payload) => ({ data: payload as Record<string, unknown> })),
    );
  }

  async notify(input: NotifyInput): Promise<void> {
    const uniqueIds = Array.from(new Set(input.userIds.filter(Boolean)));
    if (uniqueIds.length === 0) return;

    await this.prisma.notification.createMany({
      data: uniqueIds.map((userId) => ({
        userId,
        type: input.type,
        title: input.title,
        body: input.body,
        linkUrl: input.linkUrl ?? null,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
      })),
    });

    for (const userId of uniqueIds) {
      this.emitter.emit(`user:${userId}`, {
        type: input.type,
        title: input.title,
        body: input.body,
        linkUrl: input.linkUrl ?? null,
        createdAt: new Date().toISOString(),
      });
    }

    if (input.sendEmail) {
      const users = await this.prisma.user.findMany({
        where: { id: { in: uniqueIds }, isActive: true },
        select: { id: true, email: true },
      });
      await Promise.all(
        users.map((u) =>
          this.mailService.sendEmail({
            to: u.email,
            subject: input.title,
            text: input.body,
          }),
        ),
      );
    }
  }

  async listForUser(userId: string, unreadOnly = false, limit = 30) {
    const [items, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: {
          userId,
          ...(unreadOnly ? { readAt: null } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
      this.prisma.notification.count({
        where: { userId, readAt: null },
      }),
    ]);

    return { items, unreadCount };
  }

  async markRead(userId: string, notificationId: string) {
    await this.prisma.notification.updateMany({
      where: { id: notificationId, userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { ok: true };
  }

  async markAllRead(userId: string) {
    const res = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { updated: res.count };
  }
}
