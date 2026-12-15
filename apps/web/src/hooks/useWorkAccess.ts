import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../lib/api';
import { useAuth } from './useAuth';

export interface WorkAccessSummary {
  isAdmin: boolean;
  departmentId: string | null;
  headedDepartmentIds: string[];
  leadership: Array<{
    scope: 'DEPARTMENT' | 'PROJECT' | 'TEAM';
    scopeId: string;
    role: string;
    delegatedPerms: string[];
  }>;
  teamCount: number;
  permissions: string[];
}

export function useWorkAccess() {
  const { user } = useAuth();

  const query = useQuery({
    queryKey: ['workspace-permissions', user?.id],
    enabled: Boolean(user?.id),
    staleTime: 60_000,
    queryFn: () =>
      apiClient
        .get<{ success: boolean } & WorkAccessSummary>('/workspace/permissions')
        .then((r) => r.data),
  });

  const data = query.data;
  const isAdmin =
    data?.isAdmin ?? (user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN');
  const perms = new Set(data?.permissions ?? []);
  const headedDepartmentIds = data?.headedDepartmentIds ?? [];
  const leadership = data?.leadership ?? [];

  const isProjectManager = leadership.some((l) => l.role === 'PROJECT_MANAGER');
  const isTeamLeader = leadership.some(
    (l) => l.role === 'TEAM_LEADER' || l.role === 'TEAM_SUB_LEADER',
  );

  const can = (permission: string) => isAdmin || perms.has(permission);
  const isDeptHead = (departmentId?: string | null) =>
    Boolean(
      isAdmin || (departmentId && headedDepartmentIds.includes(departmentId)),
    );

  return {
    isLoading: query.isLoading,
    isAdmin,
    departmentId: data?.departmentId ?? null,
    headedDepartmentIds,
    leadership,
    teamCount: data?.teamCount ?? 0,
    isProjectManager,
    isTeamLeader,
    can,
    isDeptHead,
  };
}
