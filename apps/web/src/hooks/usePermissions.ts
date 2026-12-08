import { useQuery } from '@tanstack/react-query';
import { useAuth } from './useAuth';
import { getMyPermissions, PermissionScope } from '../lib/platform-api';

export function usePermissions() {
  const { user, isAuthenticated } = useAuth();

  const query = useQuery({
    queryKey: ['my-permissions', user?.id],
    queryFn: () => getMyPermissions().then((r) => r.data.data.permissions),
    enabled: isAuthenticated && Boolean(user?.id),
    staleTime: 60_000,
  });

  const permissions = query.data ?? {};

  const hasPermission = (key?: string): boolean => {
    if (!key) return true;
    if (user?.role === 'SUPER_ADMIN') return true;
    return Boolean(permissions[key]);
  };

  const getScope = (key: string): PermissionScope | null => {
    if (user?.role === 'SUPER_ADMIN') return 'ALL';
    return permissions[key] ?? null;
  };

  return {
    permissions,
    isLoading: query.isLoading,
    hasPermission,
    getScope,
  };
}
