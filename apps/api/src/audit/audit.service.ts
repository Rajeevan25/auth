import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface AuditLogInput {
  scope?: 'COMPANY' | 'SYSTEM';
  actorId?: string;
  actorEmail?: string;
  action: string;
  entityType: string;
  entityId?: string;
  before?: unknown;
  after?: unknown;
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async log(input: AuditLogInput): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          scope: input.scope ?? 'COMPANY',
          actorId: input.actorId ?? null,
          actorEmail: input.actorEmail ?? null,
          action: input.action,
          entityType: input.entityType,
          entityId: input.entityId ?? null,
          beforeJson:
            input.before !== undefined
              ? (input.before as Prisma.InputJsonValue)
              : Prisma.JsonNull,
          afterJson:
            input.after !== undefined
              ? (input.after as Prisma.InputJsonValue)
              : Prisma.JsonNull,
          ipAddress: input.ipAddress ?? null,
          userAgent: input.userAgent ?? null,
        },
      });
    } catch (err) {
      this.logger.warn(
        `Failed to record audit log (${input.action}): ${(err as Error).message}`,
      );
    }
  }

  async findLogs(params: {
    scope: 'COMPANY' | 'SYSTEM';
    action?: string;
    entityType?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(100, Math.max(1, params.limit ?? 25));
    const where: Prisma.AuditLogWhereInput = {
      scope: params.scope,
      ...(params.action ? { action: params.action } : {}),
      ...(params.entityType ? { entityType: params.entityType } : {}),
      ...(params.search
        ? {
            OR: [
              { actorEmail: { contains: params.search, mode: 'insensitive' } },
              { action: { contains: params.search, mode: 'insensitive' } },
              { entityType: { contains: params.search, mode: 'insensitive' } },
              { entityId: { contains: params.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }
}
