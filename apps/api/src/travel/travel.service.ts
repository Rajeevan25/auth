import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NumberingService } from '../platform/numbering/numbering.service';
import { NotificationsService } from '../platform/notifications/notifications.service';

@Injectable()
export class TravelService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly numbering: NumberingService,
    private readonly notifications: NotificationsService,
  ) {}

  private canApprove(
    requester: { id: string; role: string; managerId: string | null },
    actor: { userId: string; role: string },
  ): boolean {
    if (requester.id === actor.userId) return false;
    if (requester.managerId && requester.managerId === actor.userId) return true;

    const reqRole = requester.role;
    const actRole = actor.role;

    if (reqRole === UserRole.SUPER_ADMIN) {
      return actRole === UserRole.SUPER_ADMIN;
    }
    if (reqRole === UserRole.ADMIN) {
      return actRole === UserRole.SUPER_ADMIN;
    }
    if (
      ([UserRole.HR_MANAGER, UserRole.FINANCE_MANAGER, UserRole.MANAGER] as string[]).includes(
        reqRole,
      )
    ) {
      return ([UserRole.SUPER_ADMIN, UserRole.ADMIN] as string[]).includes(actRole);
    }

    return (
      [
        UserRole.SUPER_ADMIN,
        UserRole.ADMIN,
        UserRole.HR_MANAGER,
        UserRole.FINANCE_MANAGER,
      ] as string[]
    ).includes(actRole);
  }

  async listRequests(actor: { userId: string; role: string }, scope: 'mine' | 'all') {
    const requests = await this.prisma.travelRequest.findMany({
      where: scope === 'mine' ? { employeeId: actor.userId } : undefined,
      orderBy: { createdAt: 'desc' },
    });

    const empIds = Array.from(new Set(requests.map((r) => r.employeeId)));
    const users = empIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: empIds } },
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            managerId: true,
            department: { select: { name: true } },
          },
        })
      : [];
    const userMap = new Map(users.map((u) => [u.id, u]));

    const mapped = requests.map((r) => ({
      ...r,
      employee: userMap.get(r.employeeId) ?? null,
    }));

    if (scope === 'mine') return mapped;

    return mapped.filter((r) =>
      r.employee ? this.canApprove(r.employee, actor) : false,
    );
  }

  async createRequest(
    employeeId: string,
    dto: {
      purpose: string;
      destination: string;
      departureDate: string;
      returnDate: string;
      estimatedCost: number;
      currency?: string;
      travelMode?: string;
      advanceNeeded?: boolean;
      advanceAmount?: number;
      notes?: string;
    },
  ) {
    if (!dto.purpose?.trim() || !dto.destination?.trim()) {
      throw new BadRequestException('Purpose and destination are required');
    }

    const requestNumber = await this.numbering.next('TRAVEL_REQ', undefined, {
      prefix: 'TRV-',
      padding: 5,
    });

    const created = await this.prisma.travelRequest.create({
      data: {
        requestNumber,
        employeeId,
        purpose: dto.purpose.trim(),
        destination: dto.destination.trim(),
        departureDate: new Date(dto.departureDate),
        returnDate: new Date(dto.returnDate),
        estimatedCost: dto.estimatedCost,
        currency: dto.currency ?? 'LKR',
        travelMode: dto.travelMode ?? 'FLIGHT',
        advanceNeeded: Boolean(dto.advanceNeeded),
        advanceAmount: dto.advanceAmount ?? 0,
        notes: dto.notes ?? null,
      },
    });

    const employee = await this.prisma.user.findUnique({
      where: { id: employeeId },
      select: { name: true, role: true, managerId: true },
    });
    const approverIds: string[] = [];
    if (employee?.managerId) {
      approverIds.push(employee.managerId);
    } else {
      const targetRoles: UserRole[] =
        employee?.role === UserRole.SUPER_ADMIN || employee?.role === UserRole.ADMIN
          ? [UserRole.SUPER_ADMIN]
          : ([UserRole.HR_MANAGER, UserRole.FINANCE_MANAGER, UserRole.MANAGER] as string[]).includes(
                employee?.role ?? '',
              )
            ? [UserRole.ADMIN, UserRole.SUPER_ADMIN]
            : [UserRole.HR_MANAGER, UserRole.FINANCE_MANAGER];

      const fallback = await this.prisma.user.findMany({
        where: {
          role: { in: targetRoles },
          isActive: true,
          id: { not: employeeId },
        },
        select: { id: true },
        take: 5,
      });
      approverIds.push(...fallback.map((u) => u.id));
    }

    await this.notifications.notify({
      userIds: approverIds,
      type: 'TRAVEL_SUBMITTED',
      title: `Travel Approval Needed: ${created.requestNumber}`,
      body: `${employee?.name ?? 'Employee'} requested travel to ${created.destination} (${created.currency} ${Number(created.estimatedCost).toLocaleString()}).`,
      linkUrl: '/me/travel',
      entityType: 'TRAVEL_REQUEST',
      entityId: created.id,
    });

    return created;
  }

  async reviewRequest(
    id: string,
    actor: { userId: string; role: string },
    dto: { status: 'APPROVED' | 'REJECTED' | 'COMPLETED'; notes?: string },
  ) {
    const req = await this.prisma.travelRequest.findUnique({ where: { id } });
    if (!req) throw new NotFoundException('Travel request not found');

    if (req.employeeId === actor.userId) {
      throw new ForbiddenException('You cannot approve or reject your own travel request');
    }

    const requester = await this.prisma.user.findUnique({
      where: { id: req.employeeId },
      select: { id: true, role: true, managerId: true },
    });
    if (!requester || !this.canApprove(requester, actor)) {
      throw new ForbiddenException(
        'Only a direct manager or higher-role approver can review this travel request',
      );
    }

    const updated = await this.prisma.travelRequest.update({
      where: { id },
      data: {
        status: dto.status,
        approvedById: dto.status === 'APPROVED' ? actor.userId : req.approvedById,
        approvedAt: dto.status === 'APPROVED' ? new Date() : req.approvedAt,
        notes: dto.notes ?? req.notes,
      },
    });

    await this.notifications.notify({
      userIds: [req.employeeId],
      type: 'TRAVEL_STATUS',
      title: `Travel Request ${req.requestNumber} ${dto.status}`,
      body: `${req.destination}: ${req.purpose}`,
      linkUrl: '/me/travel',
      entityType: 'TRAVEL_REQUEST',
      entityId: req.id,
    });

    return updated;
  }
}
