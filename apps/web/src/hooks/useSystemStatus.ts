import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../lib/api';

export interface SystemStatusResponse {
  success: boolean;
  maintenance: {
    enabled?: boolean;
    message?: string;
    retryAfterSeconds?: number;
  };
  announcement: {
    enabled?: boolean;
    title?: string;
    message?: string;
    severity?: 'INFO' | 'WARNING' | 'CRITICAL' | string;
  };
  featureFlags: Record<string, boolean>;
}

export function useSystemStatus() {
  return useQuery({
    queryKey: ['system-status'],
    queryFn: () =>
      apiClient.get<SystemStatusResponse>('/health/system-status').then((r) => r.data),
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: false,
  });
}
