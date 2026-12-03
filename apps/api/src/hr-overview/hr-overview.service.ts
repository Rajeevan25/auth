import { Injectable } from '@nestjs/common';
import {
  ApplicationStatus,
  AttendanceCorrectionStatus,
  AttendanceStatus,
  EmploymentStatus,
  EmploymentType,
  GoalStatus,
  InterviewStatus,
  LeaveRequestStatus,
  OfferStatus,
  OvertimeStatus,
  PayrollRunStatus,
  PerformanceCycleStatus,
  PipStatus,
  RequisitionStatus,
  ReviewStatus,
  VacancyStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface HrOverviewFilters {
  departmentId?: string;
  branch?: string;
  months?: number;
}

@Injectable()
export class HrOverviewService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(filters: HrOverviewFilters = {}) {
    const now = new Date();
    const monthsWindow = Math.min(Math.max(filters.months ?? 6, 3), 12);

    const startOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const endOfToday = new Date(startOfToday);
    endOfToday.setUTCDate(endOfToday.getUTCDate() + 1);

    const thirtyDaysAgo = new Date(startOfToday);
    thirtyDaysAgo.setUTCDate(thirtyDaysAgo.getUTCDate() - 30);

    const thirtyDaysAhead = new Date(startOfToday);
    thirtyDaysAhead.setUTCDate(thirtyDaysAhead.getUTCDate() + 30);

    const fourteenDaysAgo = new Date(startOfToday);
    fourteenDaysAgo.setUTCDate(fourteenDaysAgo.getUTCDate() - 13);

    const trendStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (monthsWindow - 1), 1));

    const userWhere = {
      ...(filters.departmentId ? { departmentId: filters.departmentId } : {}),
      ...(filters.branch
        ? {
            OR: [
              { department: { branchLocation: filters.branch } },
              { profile: { workLocation: filters.branch } },
            ],
          }
        : {}),
    };

    const [
      users,
      departments,
      designations,
      todayAttendance,
      recentAttendance,
      pendingAttendanceCorrections,
      pendingOvertimeCount,
      pendingLeaveRequests,
      approvedLeaveToday,
      leaveBalances,
      leaveRequestsInWindow,
      openVacancies,
      pendingRequisitions,
      applications,
      interviewsScheduled,
      offers,
      activeCycles,
      reviews,
      goals,
      activePips,
      competencyScores,
      payrollRuns,
    ] = await Promise.all([
      this.prisma.user.findMany({
        where: userWhere,
        select: {
          id: true,
          isActive: true,
          createdAt: true,
          departmentId: true,
          designationId: true,
          department: { select: { id: true, name: true, branchLocation: true } },
          designation: { select: { id: true, name: true } },
          profile: {
            select: {
              joiningDate: true,
              employmentType: true,
              employmentStatus: true,
              probationEndDate: true,
              exitDate: true,
              workLocation: true,
            },
          },
        },
      }),
      this.prisma.department.findMany({
        where: { isActive: true },
        select: { id: true, name: true, branchLocation: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.designation.findMany({
        where: { isActive: true },
        select: { id: true, name: true },
        orderBy: { level: 'asc' },
      }),
      this.prisma.attendanceRecord.findMany({
        where: {
          workDate: { gte: startOfToday, lt: endOfToday },
          user: userWhere,
        },
        select: {
          status: true,
          lateMinutes: true,
          earlyDepartureMinutes: true,
          overtimeMinutes: true,
          notes: true,
        },
      }),
      this.prisma.attendanceRecord.findMany({
        where: {
          workDate: { gte: fourteenDaysAgo, lt: endOfToday },
          user: userWhere,
        },
        select: {
          workDate: true,
          status: true,
          overtimeMinutes: true,
        },
        orderBy: { workDate: 'asc' },
      }),
      this.prisma.attendanceCorrection.count({
        where: { status: AttendanceCorrectionStatus.PENDING, user: userWhere },
      }),
      this.prisma.attendanceRecord.count({
        where: { overtimeStatus: OvertimeStatus.PENDING, user: userWhere },
      }),
      this.prisma.leaveRequest.count({
        where: {
          status: { in: [LeaveRequestStatus.SUBMITTED, LeaveRequestStatus.IN_REVIEW] },
          employee: userWhere,
        },
      }),
      this.prisma.leaveRequest.count({
        where: {
          status: LeaveRequestStatus.APPROVED,
          startDate: { lte: startOfToday },
          endDate: { gte: startOfToday },
          employee: userWhere,
        },
      }),
      this.prisma.leaveBalance.findMany({
        where: {
          year: now.getUTCFullYear(),
          employee: userWhere,
        },
        select: {
          used: true,
          entitled: true,
          leaveType: { select: { name: true } },
        },
      }),
      this.prisma.leaveRequest.findMany({
        where: {
          status: LeaveRequestStatus.APPROVED,
          startDate: { gte: trendStart },
          employee: userWhere,
        },
        select: {
          totalDays: true,
          employee: { select: { department: { select: { name: true } } } },
        },
      }),
      this.prisma.jobVacancy.findMany({
        where: {
          status: VacancyStatus.PUBLISHED,
          ...(filters.departmentId ? { departmentId: filters.departmentId } : {}),
        },
        select: {
          id: true,
          title: true,
          openings: true,
          departmentId: true,
        },
      }),
      this.prisma.hiringRequisition.count({
        where: {
          status: { in: [RequisitionStatus.SUBMITTED, RequisitionStatus.IN_APPROVAL] },
          ...(filters.departmentId ? { departmentId: filters.departmentId } : {}),
        },
      }),
      this.prisma.application.findMany({
        where: filters.departmentId ? { vacancy: { departmentId: filters.departmentId } } : undefined,
        select: {
          id: true,
          status: true,
          appliedAt: true,
          updatedAt: true,
        },
      }),
      this.prisma.interview.count({
        where: {
          status: { in: [InterviewStatus.SCHEDULED, InterviewStatus.RESCHEDULED] },
          scheduledStartUtc: { gte: startOfToday },
        },
      }),
      this.prisma.offer.findMany({
        where: filters.departmentId ? { departmentId: filters.departmentId } : undefined,
        select: {
          status: true,
          acceptedAt: true,
          application: { select: { appliedAt: true } },
        },
      }),
      this.prisma.performanceCycle.count({
        where: { status: PerformanceCycleStatus.ACTIVE },
      }),
      this.prisma.performanceReview.findMany({
        where: { reviewee: userWhere },
        select: {
          status: true,
          calibratedScore: true,
          managerOverallScore: true,
        },
      }),
      this.prisma.performanceGoal.findMany({
        where: filters.departmentId ? { departmentId: filters.departmentId } : undefined,
        select: { status: true },
      }),
      this.prisma.performanceImprovementPlan.count({
        where: { status: PipStatus.ACTIVE, employee: userWhere },
      }),
      this.prisma.employeeCompetencyScore.findMany({
        where: { user: userWhere },
        select: { currentLevel: true },
      }),
      this.prisma.payrollRun.findMany({
        orderBy: { periodStart: 'desc' },
        take: monthsWindow,
        select: {
          id: true,
          runCode: true,
          periodStart: true,
          periodEnd: true,
          status: true,
          totalEmployees: true,
          totalGross: true,
          totalNet: true,
          totalEmployerContributions: true,
          paymentBatches: {
            select: { status: true },
            take: 1,
            orderBy: { createdAt: 'desc' },
          },
        },
      }),
    ]);

    // ─── A. Workforce Overview ────────────────────────────────────────────────
    const totalEmployees = users.length;
    const activeEmployees = users.filter(
      (u) =>
        u.isActive &&
        u.profile?.employmentStatus !== EmploymentStatus.RESIGNED &&
        u.profile?.employmentStatus !== EmploymentStatus.TERMINATED,
    ).length;

    const newJoiners = users.filter((u) => {
      const join = u.profile?.joiningDate ?? u.createdAt;
      return join >= thirtyDaysAgo;
    }).length;

    const resignedEmployees = users.filter(
      (u) => u.profile?.employmentStatus === EmploymentStatus.RESIGNED,
    ).length;
    const terminatedEmployees = users.filter(
      (u) => u.profile?.employmentStatus === EmploymentStatus.TERMINATED,
    ).length;
    const probationEmployees = users.filter(
      (u) => u.profile?.employmentStatus === EmploymentStatus.PROBATION,
    ).length;
    const expiringProbations = users.filter((u) => {
      const end = u.profile?.probationEndDate;
      return (
        u.profile?.employmentStatus === EmploymentStatus.PROBATION &&
        end &&
        end >= startOfToday &&
        end <= thirtyDaysAhead
      );
    }).length;

    const contractEmployees = users.filter(
      (u) => u.profile?.employmentType === EmploymentType.CONTRACT,
    ).length;
    const fullTimeEmployees = users.filter(
      (u) => (u.profile?.employmentType ?? EmploymentType.FULL_TIME) === EmploymentType.FULL_TIME,
    ).length;
    const partTimeEmployees = users.filter(
      (u) => u.profile?.employmentType === EmploymentType.PART_TIME,
    ).length;

    const exitsTotal = resignedEmployees + terminatedEmployees;
    const turnoverRate =
      totalEmployees > 0 ? Number(((exitsTotal / totalEmployees) * 100).toFixed(1)) : 0;

    const countBy = (items: Array<string>) => {
      const map = new Map<string, number>();
      for (const item of items) {
        map.set(item, (map.get(item) ?? 0) + 1);
      }
      return Array.from(map.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count);
    };

    const byDepartment = countBy(users.map((u) => u.department?.name ?? 'Unassigned'));
    const byBranch = countBy(
      users.map((u) => u.profile?.workLocation ?? u.department?.branchLocation ?? 'HQ / Unspecified'),
    );
    const byDesignation = countBy(users.map((u) => u.designation?.name ?? 'Unassigned'));
    const byEmploymentType = countBy(
      users.map((u) => u.profile?.employmentType ?? EmploymentType.FULL_TIME),
    );

    // ─── B. Attendance Overview ───────────────────────────────────────────────
    const presentToday = todayAttendance.filter(
      (a) => a.status === AttendanceStatus.PRESENT || a.status === AttendanceStatus.LATE,
    ).length;
    const absentToday = todayAttendance.filter((a) => a.status === AttendanceStatus.ABSENT).length;
    const lateArrivals = todayAttendance.filter(
      (a) => a.status === AttendanceStatus.LATE || a.lateMinutes > 0,
    ).length;
    const earlyDepartures = todayAttendance.filter((a) => a.earlyDepartureMinutes > 0).length;
    const workingRemotely = todayAttendance.filter((a) =>
      (a.notes ?? '').toLowerCase().includes('remote'),
    ).length;
    const overtimeHours = Number(
      (recentAttendance.reduce((sum, r) => sum + r.overtimeMinutes, 0) / 60).toFixed(1),
    );

    // ─── C. Recruitment Overview ──────────────────────────────────────────────
    const applicationsReceived = applications.length;
    const shortlistedStatuses: ApplicationStatus[] = [
      ApplicationStatus.SHORTLISTED,
      ApplicationStatus.ASSESSMENT_PENDING,
      ApplicationStatus.ASSESSMENT_COMPLETED,
      ApplicationStatus.INTERVIEW_SCHEDULED,
      ApplicationStatus.INTERVIEW_IN_PROGRESS,
      ApplicationStatus.INTERVIEW_PASSED,
      ApplicationStatus.FINAL_REVIEW,
      ApplicationStatus.SELECTED,
      ApplicationStatus.OFFER_PREPARATION,
      ApplicationStatus.OFFER_SENT,
      ApplicationStatus.OFFER_ACCEPTED,
      ApplicationStatus.HIRED,
    ];
    const candidatesShortlisted = applications.filter((a) =>
      shortlistedStatuses.includes(a.status),
    ).length;
    const pendingOfferStatuses: OfferStatus[] = [
      OfferStatus.DRAFT,
      OfferStatus.HR_REVIEW,
      OfferStatus.SALARY_APPROVAL,
      OfferStatus.MGMT_APPROVAL,
      OfferStatus.SENT,
    ];
    const offersPending = offers.filter((o) => pendingOfferStatuses.includes(o.status)).length;
    const offersAccepted = offers.filter((o) => o.status === OfferStatus.ACCEPTED).length;

    const acceptedOffersWithDates = offers.filter((o) => o.status === OfferStatus.ACCEPTED && o.acceptedAt);
    const avgTimeToHireDays =
      acceptedOffersWithDates.length > 0
        ? Math.round(
            acceptedOffersWithDates.reduce((sum, o) => {
              const diffMs = o.acceptedAt!.getTime() - o.application.appliedAt.getTime();
              return sum + Math.max(0, diffMs / (1000 * 60 * 60 * 24));
            }, 0) / acceptedOffersWithDates.length,
          )
        : 0;

    // ─── D. Leave Overview ────────────────────────────────────────────────────
    const leaveUtilMap = new Map<string, { used: number; entitled: number }>();
    for (const lb of leaveBalances) {
      const key = lb.leaveType.name;
      const cur = leaveUtilMap.get(key) ?? { used: 0, entitled: 0 };
      cur.used += Number(lb.used);
      cur.entitled += Number(lb.entitled);
      leaveUtilMap.set(key, cur);
    }
    const leaveUtilization = Array.from(leaveUtilMap.entries()).map(([leaveType, v]) => ({
      leaveType,
      usedDays: Number(v.used.toFixed(1)),
      entitledDays: Number(v.entitled.toFixed(1)),
      utilizationPercent: v.entitled > 0 ? Number(((v.used / v.entitled) * 100).toFixed(1)) : 0,
    }));

    const deptLeaveMap = new Map<string, number>();
    for (const lr of leaveRequestsInWindow) {
      const dept = lr.employee.department?.name ?? 'Unassigned';
      deptLeaveMap.set(dept, (deptLeaveMap.get(dept) ?? 0) + Number(lr.totalDays));
    }
    const departmentLeaveTrends = Array.from(deptLeaveMap.entries())
      .map(([department, days]) => ({ department, days: Number(days.toFixed(1)) }))
      .sort((a, b) => b.days - a.days);

    // ─── E. Performance Overview ──────────────────────────────────────────────
    const completedReviewStatuses: ReviewStatus[] = [
      ReviewStatus.MANAGER_REVIEWED,
      ReviewStatus.CALIBRATED,
      ReviewStatus.ACKNOWLEDGED,
    ];
    const reviewsCompleted = reviews.filter((r) => completedReviewStatuses.includes(r.status)).length;
    const reviewsPending = reviews.length - reviewsCompleted;
    const goalsCompleted = goals.filter((g) => g.status === GoalStatus.COMPLETED).length;
    const goalsAchievedPercent =
      goals.length > 0 ? Number(((goalsCompleted / goals.length) * 100).toFixed(1)) : 0;
    const competencyGaps = competencyScores.filter((c) => c.currentLevel < 3).length;

    // ─── F. Payroll Overview (Aggregated only) ────────────────────────────────
    const latestRun = payrollRuns[0] ?? null;
    const pendingPayrollStatuses: PayrollRunStatus[] = [
      PayrollRunStatus.UNDER_REVIEW,
      PayrollRunStatus.PENDING_APPROVAL,
    ];
    const pendingPayrollApproval = payrollRuns.filter((r) =>
      pendingPayrollStatuses.includes(r.status),
    ).length;

    // ─── Charts ───────────────────────────────────────────────────────────────
    const monthBuckets: Array<{ key: string; label: string; start: Date; end: Date }> = [];
    for (let i = monthsWindow - 1; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const next = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
      monthBuckets.push({
        key: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`,
        label: d.toLocaleString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' }),
        start: d,
        end: next,
      });
    }

    const headcountTrend = monthBuckets.map((b) => {
      const headcount = users.filter((u) => {
        const joined = u.profile?.joiningDate ?? u.createdAt;
        const exited = u.profile?.exitDate;
        return joined < b.end && (!exited || exited >= b.start);
      }).length;
      const newHires = users.filter((u) => {
        const joined = u.profile?.joiningDate ?? u.createdAt;
        return joined >= b.start && joined < b.end;
      }).length;
      return { month: b.label, headcount, newHires };
    });

    const turnoverTrend = monthBuckets.map((b) => {
      const exits = users.filter((u) => {
        const exited = u.profile?.exitDate;
        return exited && exited >= b.start && exited < b.end;
      }).length;
      return { month: b.label, exits };
    });

    const recruitmentFunnel = [
      { stage: 'Applied', count: applicationsReceived },
      { stage: 'Shortlisted', count: candidatesShortlisted },
      { stage: 'Interviewing', count: interviewsScheduled },
      { stage: 'Offered', count: offers.length },
      { stage: 'Hired', count: offersAccepted },
    ];

    const attendanceByDay = new Map<string, { present: number; absent: number; late: number }>();
    for (const r of recentAttendance) {
      const dayKey = r.workDate.toISOString().slice(5, 10);
      const cur = attendanceByDay.get(dayKey) ?? { present: 0, absent: 0, late: 0 };
      if (r.status === AttendanceStatus.PRESENT) cur.present += 1;
      else if (r.status === AttendanceStatus.LATE) {
        cur.present += 1;
        cur.late += 1;
      } else if (r.status === AttendanceStatus.ABSENT) cur.absent += 1;
      attendanceByDay.set(dayKey, cur);
    }
    const attendanceTrend = Array.from(attendanceByDay.entries()).map(([date, counts]) => ({
      date,
      ...counts,
    }));

    const calibratedStatuses: ReviewStatus[] = [
      ReviewStatus.CALIBRATED,
      ReviewStatus.ACKNOWLEDGED,
    ];
    const performanceDistribution = [
      { bucket: 'Not Started', count: reviews.filter((r) => r.status === ReviewStatus.NOT_STARTED).length },
      { bucket: 'Self Submitted', count: reviews.filter((r) => r.status === ReviewStatus.SELF_SUBMITTED).length },
      { bucket: 'Manager Reviewed', count: reviews.filter((r) => r.status === ReviewStatus.MANAGER_REVIEWED).length },
      {
        bucket: 'Calibrated / Ack',
        count: reviews.filter((r) => calibratedStatuses.includes(r.status)).length,
      },
    ];

    const payrollCostTrend = [...payrollRuns]
      .reverse()
      .map((r) => ({
        period: r.runCode,
        gross: Number(r.totalGross),
        net: Number(r.totalNet),
        employerContrib: Number(r.totalEmployerContributions),
      }));

    // ─── Actionable Alerts & Staffing Shortages ───────────────────────────────
    const deptNameById = new Map(departments.map((d) => [d.id, d.name]));
    const shortageMap = new Map<string, number>();
    for (const v of openVacancies) {
      const dept = deptNameById.get(v.departmentId) ?? 'Unassigned';
      shortageMap.set(dept, (shortageMap.get(dept) ?? 0) + v.openings);
    }
    const staffingShortages = Array.from(shortageMap.entries())
      .map(([department, openPositions]) => ({ department, openPositions }))
      .sort((a, b) => b.openPositions - a.openPositions);

    const attentionItems: Array<{ id: string; severity: 'high' | 'medium' | 'info'; title: string; detail: string; route: string }> = [];
    if (pendingLeaveRequests > 0) {
      attentionItems.push({
        id: 'pending-leave',
        severity: 'medium',
        title: `${pendingLeaveRequests} Leave Request(s) Awaiting Approval`,
        detail: 'Pending manager or HR review.',
        route: '/leave/manage',
      });
    }
    if (pendingAttendanceCorrections + pendingOvertimeCount > 0) {
      attentionItems.push({
        id: 'attendance-exceptions',
        severity: 'medium',
        title: `${pendingAttendanceCorrections + pendingOvertimeCount} Attendance Exception(s)`,
        detail: `${pendingAttendanceCorrections} corrections, ${pendingOvertimeCount} overtime approvals pending.`,
        route: '/hr/attendance',
      });
    }
    if (pendingPayrollApproval > 0) {
      attentionItems.push({
        id: 'payroll-approval',
        severity: 'high',
        title: `${pendingPayrollApproval} Payroll Run(s) Pending Approval`,
        detail: 'Requires HR/Finance verification before disbursement.',
        route: '/hr/payroll',
      });
    }
    if (expiringProbations > 0) {
      attentionItems.push({
        id: 'expiring-probation',
        severity: 'info',
        title: `${expiringProbations} Probation Period(s) Ending Within 30 Days`,
        detail: 'Schedule confirmation reviews with department managers.',
        route: '/users',
      });
    }
    if (staffingShortages.length > 0) {
      const totalOpen = staffingShortages.reduce((s, d) => s + d.openPositions, 0);
      attentionItems.push({
        id: 'staffing-shortages',
        severity: 'info',
        title: `${totalOpen} Open Headcount Across ${staffingShortages.length} Department(s)`,
        detail: `Top need: ${staffingShortages[0].department} (${staffingShortages[0].openPositions} open).`,
        route: '/recruitment',
      });
    }

    return {
      filterOptions: {
        departments: departments.map((d) => ({ id: d.id, name: d.name })),
        branches: Array.from(
          new Set(departments.map((d) => d.branchLocation).filter((b): b is string => Boolean(b))),
        ),
        designations: designations.map((d) => ({ id: d.id, name: d.name })),
      },
      workforce: {
        totalEmployees,
        activeEmployees,
        newJoiners,
        resignedEmployees,
        terminatedEmployees,
        probationEmployees,
        expiringProbations,
        contractEmployees,
        fullTimeEmployees,
        partTimeEmployees,
        turnoverRate,
        byDepartment,
        byBranch,
        byDesignation,
        byEmploymentType,
      },
      attendance: {
        presentToday,
        absentToday,
        lateArrivals,
        earlyDepartures,
        onApprovedLeave: approvedLeaveToday,
        workingRemotely,
        overtimeHours,
        attendanceExceptions: pendingAttendanceCorrections + pendingOvertimeCount,
      },
      recruitment: {
        openVacancies: openVacancies.length,
        pendingRequisitions,
        applicationsReceived,
        candidatesShortlisted,
        interviewsScheduled,
        offersPending,
        offersAccepted,
        avgTimeToHireDays,
      },
      leave: {
        pendingLeaveRequests,
        approvedLeaveToday,
        currentlyOnLeave: approvedLeaveToday,
        leaveUtilization,
        departmentLeaveTrends,
      },
      performance: {
        activeReviewCycles: activeCycles,
        reviewsCompleted,
        reviewsPending,
        goalsAchievedPercent,
        employeesRequiringDevelopmentSupport: activePips,
        trainingAndCompetencyGaps: competencyGaps,
      },
      payroll: {
        currentPeriod: latestRun
          ? `${latestRun.periodStart.toISOString().slice(0, 10)} → ${latestRun.periodEnd.toISOString().slice(0, 10)}`
          : 'No payroll run yet',
        runCode: latestRun?.runCode ?? null,
        calculationStatus: latestRun?.status ?? 'NONE',
        pendingApprovalCount: pendingPayrollApproval,
        totalGrossPayroll: latestRun ? Number(latestRun.totalGross) : 0,
        totalNetPayroll: latestRun ? Number(latestRun.totalNet) : 0,
        employerContributions: latestRun ? Number(latestRun.totalEmployerContributions) : 0,
        paymentStatus: latestRun?.paymentBatches[0]?.status ?? 'NOT_INITIATED',
      },
      charts: {
        headcountTrend,
        departmentDistribution: byDepartment,
        recruitmentFunnel,
        turnoverTrend,
        attendanceTrend,
        leaveUtilization,
        performanceDistribution,
        payrollCostTrend,
      },
      staffingShortages,
      attentionItems,
    };
  }
}
