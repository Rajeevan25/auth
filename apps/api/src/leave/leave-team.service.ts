import { Injectable } from '@nestjs/common';
import { LeaveRequestStatus, Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LeaveCalculatorService } from './leave-calculator.service';

/** Roles that can see leave data for the whole organization. */
export const ORG_LEAVE_VIEWER_ROLES: string[] = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.HR_MANAGER,
  UserRole.HR_EXECUTIVE,
];

/** Roles that can open the Leave Management area. */
export const LEAVE_MANAGEMENT_ROLES: string[] = [
  ...ORG_LEAVE_VIEWER_ROLES,
  UserRole.MANAGER,
  UserRole.TEAM_LEAD,
];

export interface TeamRequestsQuery {
  year?: number;
  status?: LeaveRequestStatus;
  search?: string;
  page: number;
  limit: number;
}

@Injectable()
export class LeaveTeamService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly calculator: LeaveCalculatorService,
  ) {}

  /**
   * Resolve which employees the viewer may see.
   * - HR / Admin / SuperAdmin: whole organization (returns null = no restriction)
   * - Manager / Team Lead: direct reports + members of departments they head
   */
  async resolveTeamScope(
    viewerId: string,
    viewerRole: string,
  ): Promise<{ orgWide: boolean; employeeIds: string[] }> {
    if (ORG_LEAVE_VIEWER_ROLES.includes(viewerRole)) {
      return { orgWide: true, employeeIds: [] };
    }

    const members = await this.prisma.user.findMany({
      where: {
        id: { not: viewerId },
        OR: [
          { managerId: viewerId },
          { department: { headId: viewerId } },
        ],
      },
      select: { id: true },
    });

    return { orgWide: false, employeeIds: members.map((m) => m.id) };
  }

  private scopeWhere(scope: {
    orgWide: boolean;
    employeeIds: string[];
  }): Prisma.LeaveRequestWhereInput {
    return scope.orgWide ? {} : { employeeId: { in: scope.employeeIds } };
  }

  async listTeamRequests(viewerId: string, viewerRole: string, query: TeamRequestsQuery) {
    const scope = await this.resolveTeamScope(viewerId, viewerRole);

    const where: Prisma.LeaveRequestWhereInput = {
      ...this.scopeWhere(scope),
      ...(query.year ? { year: query.year } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { requestNumber: { contains: query.search, mode: 'insensitive' } },
              { employee: { name: { contains: query.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      this.prisma.leaveRequest.count({ where }),
      this.prisma.leaveRequest.findMany({
        where,
        include: {
          leaveType: true,
          employee: {
            select: {
              id: true,
              name: true,
              email: true,
              department: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);

    return {
      scope: scope.orgWide ? 'ORGANIZATION' : 'TEAM',
      total,
      page: query.page,
      limit: query.limit,
      requests: items.map((r) => ({
        id: r.id,
        requestNumber: r.requestNumber,
        employee: r.employee,
        leaveType: r.leaveType,
        startDate: this.calculator.formatUtcDate(r.startDate),
        endDate: this.calculator.formatUtcDate(r.endDate),
        durationType: r.durationType,
        totalDays: Number(r.totalDays),
        status: r.status,
        currentStage: r.currentStage,
        createdAt: r.createdAt,
      })),
    };
  }

  async getTeamCalendar(
    viewerId: string,
    viewerRole: string,
    fromStr?: string,
    toStr?: string,
  ) {
    const now = new Date();
    const from = fromStr
      ? this.calculator.parseUtcDate(fromStr)
      : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const to = toStr
      ? this.calculator.parseUtcDate(toStr)
      : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0));

    const scope = await this.resolveTeamScope(viewerId, viewerRole);

    const [leaves, holidays] = await Promise.all([
      this.prisma.leaveRequest.findMany({
        where: {
          ...this.scopeWhere(scope),
          status: {
            in: [
              LeaveRequestStatus.APPROVED,
              LeaveRequestStatus.SUBMITTED,
              LeaveRequestStatus.IN_REVIEW,
            ],
          },
          startDate: { lte: to },
          endDate: { gte: from },
        },
        include: {
          employee: { select: { id: true, name: true } },
          leaveType: { select: { name: true, color: true } },
        },
        orderBy: { startDate: 'asc' },
      }),
      this.prisma.holiday.findMany({
        where: { date: { gte: from, lte: to } },
        orderBy: { date: 'asc' },
      }),
    ]);

    return {
      scope: scope.orgWide ? 'ORGANIZATION' : 'TEAM',
      from: this.calculator.formatUtcDate(from),
      to: this.calculator.formatUtcDate(to),
      leaves: leaves.map((r) => ({
        id: r.id,
        requestNumber: r.requestNumber,
        employeeName: r.employee.name,
        leaveTypeName: r.leaveType.name,
        color: r.leaveType.color,
        startDate: this.calculator.formatUtcDate(r.startDate),
        endDate: this.calculator.formatUtcDate(r.endDate),
        totalDays: Number(r.totalDays),
        status: r.status,
      })),
      holidays: holidays.map((h) => ({
        id: h.id,
        name: h.name,
        date: this.calculator.formatUtcDate(h.date),
        isOptional: h.isOptional,
      })),
    };
  }

  async getTeamAnalytics(viewerId: string, viewerRole: string, year: number) {
    const scope = await this.resolveTeamScope(viewerId, viewerRole);

    const requests = await this.prisma.leaveRequest.findMany({
      where: {
        ...this.scopeWhere(scope),
        year,
        status: {
          in: [
            LeaveRequestStatus.APPROVED,
            LeaveRequestStatus.SUBMITTED,
            LeaveRequestStatus.IN_REVIEW,
            LeaveRequestStatus.RETURNED_FOR_CORRECTION,
            LeaveRequestStatus.REJECTED,
          ],
        },
      },
      include: {
        leaveType: { select: { name: true, color: true } },
        employee: { select: { department: { select: { name: true } } } },
      },
    });

    const approved = requests.filter((r) => r.status === LeaveRequestStatus.APPROVED);
    const round = (n: number) => Number(n.toFixed(2));

    const monthlyUsage = Array.from({ length: 12 }, (_, idx) => ({ month: idx + 1, days: 0 }));
    const byType = new Map<string, { name: string; color: string; days: number }>();
    const byDept = new Map<
      string,
      { departmentName: string; totalDays: number; requestsCount: number }
    >();

    for (const r of approved) {
      const days = Number(r.totalDays);
      const m = r.startDate.getUTCMonth();
      monthlyUsage[m].days = round(monthlyUsage[m].days + days);

      const t = byType.get(r.leaveType.name) ?? {
        name: r.leaveType.name,
        color: r.leaveType.color,
        days: 0,
      };
      t.days = round(t.days + days);
      byType.set(r.leaveType.name, t);

      const dName = r.employee.department?.name ?? 'Unassigned';
      const d = byDept.get(dName) ?? { departmentName: dName, totalDays: 0, requestsCount: 0 };
      d.totalDays = round(d.totalDays + days);
      d.requestsCount += 1;
      byDept.set(dName, d);
    }

    const pendingStatuses: LeaveRequestStatus[] = [
      LeaveRequestStatus.SUBMITTED,
      LeaveRequestStatus.IN_REVIEW,
      LeaveRequestStatus.RETURNED_FOR_CORRECTION,
    ];

    return {
      scope: scope.orgWide ? 'ORGANIZATION' : 'TEAM',
      year,
      summary: {
        approvedRequests: approved.length,
        approvedDays: round(approved.reduce((acc, r) => acc + Number(r.totalDays), 0)),
        pendingRequests: requests.filter((r) => pendingStatuses.includes(r.status)).length,
        rejectedRequests: requests.filter((r) => r.status === LeaveRequestStatus.REJECTED)
          .length,
      },
      monthlyUsage,
      byType: Array.from(byType.values()),
      departmentSummary: Array.from(byDept.values()).sort((a, b) => b.totalDays - a.totalDays),
    };
  }
}
