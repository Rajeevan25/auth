import { apiClient } from './api';

export interface AdminDashboardSummaryMetrics {
  totalUsers: number;
  activeUsers: number;
  lockedAccounts: number;
  traineeCount: number;
  roleBreakdown: Array<{ role: string; count: number }>;
  departmentBreakdown: Array<{ department: string; count: number }>;
}

export interface DashboardSummaryResponse {
  success: boolean;
  role: string;
  metrics: Partial<AdminDashboardSummaryMetrics> & Record<string, unknown>;
}

export const getDashboardSummary = () =>
  apiClient.get<DashboardSummaryResponse>('/dashboard/summary');
