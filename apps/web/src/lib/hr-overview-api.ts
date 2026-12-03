import { apiClient } from './api';

export interface HrOverviewData {
  filterOptions: {
    departments: Array<{ id: string; name: string }>;
    branches: string[];
    designations: Array<{ id: string; name: string }>;
  };
  workforce: {
    totalEmployees: number;
    activeEmployees: number;
    newJoiners: number;
    resignedEmployees: number;
    terminatedEmployees: number;
    probationEmployees: number;
    expiringProbations: number;
    contractEmployees: number;
    fullTimeEmployees: number;
    partTimeEmployees: number;
    turnoverRate: number;
    byDepartment: Array<{ name: string; count: number }>;
    byBranch: Array<{ name: string; count: number }>;
    byDesignation: Array<{ name: string; count: number }>;
    byEmploymentType: Array<{ name: string; count: number }>;
  };
  attendance: {
    presentToday: number;
    absentToday: number;
    lateArrivals: number;
    earlyDepartures: number;
    onApprovedLeave: number;
    workingRemotely: number;
    overtimeHours: number;
    attendanceExceptions: number;
  };
  recruitment: {
    openVacancies: number;
    pendingRequisitions: number;
    applicationsReceived: number;
    candidatesShortlisted: number;
    interviewsScheduled: number;
    offersPending: number;
    offersAccepted: number;
    avgTimeToHireDays: number;
  };
  leave: {
    pendingLeaveRequests: number;
    approvedLeaveToday: number;
    currentlyOnLeave: number;
    leaveUtilization: Array<{
      leaveType: string;
      usedDays: number;
      entitledDays: number;
      utilizationPercent: number;
    }>;
    departmentLeaveTrends: Array<{ department: string; days: number }>;
  };
  performance: {
    activeReviewCycles: number;
    reviewsCompleted: number;
    reviewsPending: number;
    goalsAchievedPercent: number;
    employeesRequiringDevelopmentSupport: number;
    trainingAndCompetencyGaps: number;
  };
  payroll: {
    currentPeriod: string;
    runCode: string | null;
    calculationStatus: string;
    pendingApprovalCount: number;
    totalGrossPayroll: number;
    totalNetPayroll: number;
    employerContributions: number;
    paymentStatus: string;
  };
  charts: {
    headcountTrend: Array<{ month: string; headcount: number; newHires: number }>;
    departmentDistribution: Array<{ name: string; count: number }>;
    recruitmentFunnel: Array<{ stage: string; count: number }>;
    turnoverTrend: Array<{ month: string; exits: number }>;
    attendanceTrend: Array<{ date: string; present: number; absent: number; late: number }>;
    leaveUtilization: Array<{
      leaveType: string;
      usedDays: number;
      entitledDays: number;
      utilizationPercent: number;
    }>;
    performanceDistribution: Array<{ bucket: string; count: number }>;
    payrollCostTrend: Array<{
      period: string;
      gross: number;
      net: number;
      employerContrib: number;
    }>;
  };
  staffingShortages: Array<{ department: string; openPositions: number }>;
  attentionItems: Array<{
    id: string;
    severity: 'high' | 'medium' | 'info';
    title: string;
    detail: string;
    route: string;
  }>;
}

export async function getHrOverview(params?: {
  departmentId?: string;
  branch?: string;
  months?: number;
}): Promise<HrOverviewData> {
  const res = await apiClient.get<{ success: boolean; data: HrOverviewData }>('/hr/overview', {
    params,
  });
  return res.data.data;
}
