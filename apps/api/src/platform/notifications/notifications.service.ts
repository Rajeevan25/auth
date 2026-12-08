import { Injectable } from '@nestjs/common';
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
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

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
