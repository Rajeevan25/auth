import { apiClient } from './api';
import type {
  GoalStatus,
  KpiDataSource,
  KpiDefinitionItem,
  KpiDirection,
  KpiFrequency,
  KpiMeasurementType,
  KpiRoleTemplateItem,
  KpiStatus,
  PerformanceCycleItem,
  PerformanceCycleStatus,
  PerformanceCycleType,
  PerformanceGoalItem,
  PerformanceLevel,
  PerformanceOverviewResponse,
  PerformanceRecognitionItem,
  PerformanceReviewItem,
  AssessmentDimension,
  FeedbackRelationship,
  FeedbackRequestItem,
  DashboardPerspective,
  RoleDashboardResponse,
  GoalAlignmentDetail,
  CompetencyCategory,
  CompetencyItem,
  DevelopmentActionStatus,
  DevelopmentPlanItem,
  PipItem,
  PipStatus,
  PerformanceAnalyticsResponse,
} from '../types';

export const getPerformanceOverview = (cycleId?: string) =>
  apiClient.get<{ success: boolean; overview: PerformanceOverviewResponse }>(
    '/performance/overview',
    { params: cycleId ? { cycleId } : undefined },
  );

export const getPerformanceCycles = () =>
  apiClient.get<{ success: boolean; cycles: PerformanceCycleItem[] }>(
    '/performance/cycles',
  );

export const createPerformanceCycle = (data: {
  name: string;
  description?: string | null;
  cycleType: PerformanceCycleType;
  status: PerformanceCycleStatus;
  startDate: string;
  endDate: string;
  selfReviewDeadline?: string | null;
  managerReviewDeadline?: string | null;
  calibrationDeadline?: string | null;
  projectId?: string | null;
}) =>
  apiClient.post<{ success: boolean; cycle: PerformanceCycleItem }>(
    '/performance/cycles',
    data,
  );

export const updatePerformanceCycle = (
  id: string,
  data: Partial<{
    name: string;
    description: string | null;
    cycleType: PerformanceCycleType;
    status: PerformanceCycleStatus;
    startDate: string;
    endDate: string;
  }>,
) =>
  apiClient.patch<{ success: boolean; cycle: PerformanceCycleItem }>(
    `/performance/cycles/${id}`,
    data,
  );

export const getPerformanceGoals = (params?: {
  level?: PerformanceLevel;
  cycleId?: string;
  status?: GoalStatus;
  search?: string;
}) =>
  apiClient.get<{ success: boolean; goals: PerformanceGoalItem[] }>(
    '/performance/goals',
    { params },
  );

export const createPerformanceGoal = (data: {
  title: string;
  description?: string | null;
  level: PerformanceLevel;
  status?: GoalStatus;
  weight?: number;
  targetDate?: string | null;
  cycleId?: string | null;
  parentGoalId?: string | null;
  employeeId?: string | null;
  teamId?: string | null;
  projectId?: string | null;
  departmentId?: string | null;
}) =>
  apiClient.post<{ success: boolean; goal: PerformanceGoalItem }>(
    '/performance/goals',
    data,
  );

export const updatePerformanceGoal = (
  id: string,
  data: Partial<{
    title: string;
    description: string | null;
    status: GoalStatus;
    weight: number;
    progressPercent: number;
    targetDate: string | null;
    cycleId: string | null;
    parentGoalId: string | null;
  }>,
) =>
  apiClient.patch<{ success: boolean; goal: PerformanceGoalItem }>(
    `/performance/goals/${id}`,
    data,
  );

export const getPerformanceKpis = (params?: {
  goalId?: string;
  level?: PerformanceLevel;
  cycleId?: string;
  status?: KpiStatus;
  search?: string;
}) =>
  apiClient.get<{ success: boolean; kpis: KpiDefinitionItem[] }>(
    '/performance/kpis',
    { params },
  );

export const createPerformanceKpi = (data: {
  goalId: string;
  name: string;
  description?: string | null;
  measurementType: KpiMeasurementType;
  direction: KpiDirection;
  unit?: string | null;
  targetValue: number;
  actualValue?: number;
  weight?: number;
  frequency: KpiFrequency;
  dataSource: KpiDataSource;
  periodLabel?: string | null;
}) =>
  apiClient.post<{ success: boolean; kpi: KpiDefinitionItem }>(
    '/performance/kpis',
    data,
  );

export const recordKpiEntry = (
  kpiId: string,
  data: { value: number; note?: string | null },
) =>
  apiClient.post<{ success: boolean }>(`/performance/kpis/${kpiId}/entries`, data);

export const getKpiTemplates = (designationId?: string) =>
  apiClient.get<{ success: boolean; templates: KpiRoleTemplateItem[] }>(
    '/performance/kpi-templates',
    { params: designationId ? { designationId } : undefined },
  );

export const createKpiTemplate = (data: {
  designationId?: string | null;
  roleName?: string | null;
  name: string;
  description?: string | null;
  measurementType: KpiMeasurementType;
  direction: KpiDirection;
  unit?: string | null;
  defaultTarget: number;
  defaultWeight?: number;
  frequency: KpiFrequency;
  dataSource: KpiDataSource;
}) =>
  apiClient.post<{ success: boolean; template: KpiRoleTemplateItem }>(
    '/performance/kpi-templates',
    data,
  );

// ─── Phase 2: Reviews, 360 Feedback & Recognition ─────────────────────────────
export const getPerformanceReviews = (cycleId?: string) =>
  apiClient.get<{ success: boolean; reviews: PerformanceReviewItem[] }>(
    '/performance/reviews',
    { params: cycleId ? { cycleId } : undefined },
  );

export const createOrGetPerformanceReview = (data: {
  cycleId: string;
  revieweeId?: string;
  reviewerId?: string;
}) =>
  apiClient.post<{ success: boolean; review: PerformanceReviewItem }>(
    '/performance/reviews',
    data,
  );

export const submitSelfAssessment = (
  reviewId: string,
  data: {
    selfSummary?: string | null;
    dimensions: Array<{
      dimension: AssessmentDimension;
      score: number;
      comment?: string | null;
    }>;
  },
) =>
  apiClient.post<{ success: boolean; review: PerformanceReviewItem }>(
    `/performance/reviews/${reviewId}/self-assessment`,
    data,
  );

export const submitManagerReview = (
  reviewId: string,
  data: {
    managerSummary?: string | null;
    dimensions: Array<{
      dimension: AssessmentDimension;
      score: number;
      comment?: string | null;
    }>;
  },
) =>
  apiClient.post<{ success: boolean; review: PerformanceReviewItem }>(
    `/performance/reviews/${reviewId}/manager-review`,
    data,
  );

export const acknowledgePerformanceReview = (reviewId: string) =>
  apiClient.post<{ success: boolean; review: PerformanceReviewItem }>(
    `/performance/reviews/${reviewId}/acknowledge`,
  );

export const getFeedbackRequests = () =>
  apiClient.get<{ success: boolean; requests: FeedbackRequestItem[] }>(
    '/performance/feedback',
  );

export const request360Feedback = (data: {
  cycleId?: string | null;
  subjectUserId: string;
  reviewerId: string;
  relationship: FeedbackRelationship;
  isAnonymous: boolean;
  prompt?: string | null;
}) =>
  apiClient.post<{ success: boolean; request: FeedbackRequestItem }>(
    '/performance/feedback/requests',
    data,
  );

export const submit360Feedback = (
  requestId: string,
  data: {
    overallRating: number;
    strengths: string;
    improvements?: string | null;
    comments?: string | null;
  },
) =>
  apiClient.post<{ success: boolean }>(
    `/performance/feedback/requests/${requestId}/submit`,
    data,
  );

export const getRecognitions = () =>
  apiClient.get<{ success: boolean; recognitions: PerformanceRecognitionItem[] }>(
    '/performance/recognitions',
  );

export const giveRecognition = (data: {
  recipientId: string;
  badge: string;
  category: string;
  message: string;
  goalId?: string | null;
  isPublic?: boolean;
}) =>
  apiClient.post<{
    success: boolean;
    recognition: PerformanceRecognitionItem;
  }>('/performance/recognitions', data);

// ─── Phase 3: Live KPI Sync, Role Dashboards & Drill-Down ─────────────────────
export const syncLiveKpis = (kpiId?: string) =>
  apiClient.post<{ success: boolean; message: string; syncedCount: number }>(
    '/performance/kpis/sync',
    null,
    { params: kpiId ? { kpiId } : undefined },
  );

export const getRoleDashboard = (perspective: DashboardPerspective) =>
  apiClient.get<{ success: boolean; dashboard: RoleDashboardResponse }>(
    `/performance/dashboards/${perspective}`,
  );

export const getGoalAlignment = (goalId: string) =>
  apiClient.get<{ success: boolean; goal: GoalAlignmentDetail }>(
    `/performance/goals/${goalId}/alignment`,
  );

// ─── Phase 4: Competencies, Development Plans, PIP, Calibration & Analytics ───
export const getCompetencies = (userId?: string) =>
  apiClient.get<{ success: boolean; competencies: CompetencyItem[] }>(
    '/performance/competencies',
    { params: userId ? { userId } : undefined },
  );

export const createCompetency = (data: {
  name: string;
  description?: string | null;
  category: CompetencyCategory;
}) =>
  apiClient.post<{ success: boolean; competency: CompetencyItem }>(
    '/performance/competencies',
    data,
  );

export const assessCompetency = (data: {
  competencyId: string;
  userId?: string;
  currentLevel: number;
  notes?: string | null;
}) => apiClient.post<{ success: boolean }>('/performance/competencies/assess', data);

export const getDevelopmentPlans = () =>
  apiClient.get<{ success: boolean; plans: DevelopmentPlanItem[] }>(
    '/performance/development-plans',
  );

export const createDevelopmentPlan = (data: {
  userId?: string;
  title: string;
  careerGoal?: string | null;
}) =>
  apiClient.post<{ success: boolean; plan: DevelopmentPlanItem }>(
    '/performance/development-plans',
    data,
  );

export const addDevelopmentAction = (
  planId: string,
  data: { title: string; actionType: string; dueDate?: string | null },
) =>
  apiClient.post<{ success: boolean }>(
    `/performance/development-plans/${planId}/actions`,
    data,
  );

export const updateDevelopmentAction = (
  actionId: string,
  status: DevelopmentActionStatus,
) =>
  apiClient.patch<{ success: boolean }>(
    `/performance/development-actions/${actionId}`,
    { status },
  );

export const getPips = () =>
  apiClient.get<{ success: boolean; pips: PipItem[] }>('/performance/pips');

export const createPip = (data: {
  employeeId: string;
  title: string;
  reason: string;
  goalsSummary?: string | null;
  startDate: string;
  endDate: string;
}) => apiClient.post<{ success: boolean; pip: PipItem }>('/performance/pips', data);

export const addPipCheckIn = (
  pipId: string,
  data: { notes: string; progressStatus: string },
) =>
  apiClient.post<{ success: boolean }>(
    `/performance/pips/${pipId}/check-ins`,
    data,
  );

export const updatePipStatus = (
  pipId: string,
  data: { status: PipStatus; outcomeNotes?: string | null },
) => apiClient.patch<{ success: boolean }>(`/performance/pips/${pipId}`, data);

export const calibrateReview = (reviewId: string, calibratedScore: number) =>
  apiClient.patch<{ success: boolean }>(
    `/performance/reviews/${reviewId}/calibrate`,
    { calibratedScore },
  );

export const getPerformanceAnalytics = () =>
  apiClient.get<{ success: boolean; analytics: PerformanceAnalyticsResponse }>(
    '/performance/analytics',
  );
