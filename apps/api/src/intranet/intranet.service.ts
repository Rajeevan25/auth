import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../platform/notifications/notifications.service';

@Injectable()
export class IntranetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async listFeed(userId: string, postType?: string) {
    const posts = await this.prisma.intranetPost.findMany({
      where: postType ? { postType } : undefined,
      include: {
        reactions: true,
        comments: { orderBy: { createdAt: 'asc' } },
        pollOpts: true,
        acks: { where: { employeeId: userId } },
      },
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
      take: 50,
    });

    const authorIds = Array.from(new Set(posts.map((p) => p.authorId)));
    const users = authorIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: authorIds } },
          select: { id: true, name: true, role: true },
        })
      : [];
    const userMap = new Map(users.map((u) => [u.id, u]));

    return posts.map((p) => ({
      ...p,
      author: userMap.get(p.authorId) ?? { id: p.authorId, name: 'Team Member' },
      acknowledged: p.acks.length > 0,
    }));
  }

  async createPost(
    authorId: string,
    dto: {
      postType?: string;
      title: string;
      body: string;
      isPinned?: boolean;
      requiresAck?: boolean;
      eventDate?: string;
      eventLoc?: string;
      pollOptions?: string[];
    },
  ) {
    if (!dto.title?.trim() || !dto.body?.trim()) {
      throw new BadRequestException('Title and body are required');
    }

    const postType = dto.postType ?? 'NEWS';
    const post = await this.prisma.intranetPost.create({
      data: {
        authorId,
        postType,
        title: dto.title.trim(),
        body: dto.body.trim(),
        isPinned: Boolean(dto.isPinned),
        requiresAck: Boolean(dto.requiresAck),
        eventDate: dto.eventDate ? new Date(dto.eventDate) : null,
        eventLoc: dto.eventLoc ?? null,
        pollOpts:
          postType === 'POLL' && dto.pollOptions?.length
            ? {
                create: dto.pollOptions
                  .filter((o) => o.trim())
                  .map((label) => ({ label: label.trim() })),
              }
            : undefined,
      },
      include: { pollOpts: true },
    });

    if (postType === 'ANNOUNCEMENT' && post.requiresAck) {
      const users = await this.prisma.user.findMany({
        where: { isActive: true },
        select: { id: true },
        take: 200,
      });
      await this.notifications.notify({
        userIds: users.map((u) => u.id),
        type: 'INTRANET_ANNOUNCEMENT',
        title: `Important Announcement: ${post.title}`,
        body: 'Please read and acknowledge this announcement on the Company Intranet.',
        linkUrl: '/intranet',
        entityType: 'INTRANET_POST',
        entityId: post.id,
      });
    }

    return post;
  }

  async toggleReaction(postId: string, userId: string, emoji = 'LIKE') {
    const existing = await this.prisma.intranetPostReaction.findUnique({
      where: { postId_userId: { postId, userId } },
    });
    if (existing) {
      await this.prisma.intranetPostReaction.delete({ where: { id: existing.id } });
      return { reacted: false };
    }
    await this.prisma.intranetPostReaction.create({
      data: { postId, userId, emoji },
    });
    return { reacted: true };
  }

  async addComment(postId: string, authorId: string, body: string) {
    if (!body?.trim()) throw new BadRequestException('Comment body is required');
    return this.prisma.intranetPostComment.create({
      data: { postId, authorId, body: body.trim() },
    });
  }

  async acknowledgeAnnouncement(postId: string, employeeId: string) {
    return this.prisma.intranetAnnouncementAck.upsert({
      where: { postId_employeeId: { postId, employeeId } },
      update: {},
      create: { postId, employeeId },
    });
  }

  async votePoll(postId: string, optionId: string, userId: string) {
    const opt = await this.prisma.intranetPollOption.findUnique({
      where: { id: optionId },
    });
    if (!opt || opt.postId !== postId) {
      throw new NotFoundException('Poll option not found');
    }

    const existing = await this.prisma.intranetPollVote.findUnique({
      where: { postId_userId: { postId, userId } },
    });
    if (existing) {
      throw new BadRequestException('You have already voted in this poll');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.intranetPollVote.create({
        data: { postId, optionId, userId },
      });
      return tx.intranetPollOption.update({
        where: { id: optionId },
        data: { voteCount: { increment: 1 } },
      });
    });
  }
}
