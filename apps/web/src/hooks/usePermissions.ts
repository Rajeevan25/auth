import { useQuery } from '@tanstack/react-query';
import { useAuth } from './useAuth';
import { getMyPermissions, PermissionScope } from '../lib/platform-api';

export function usePermissions() {
  const { user, isAuthenticated } = useAuth();

  const query = useQuery({
    queryKey: ['my-permissions', user?.id],
    queryFn: () => getMyPermissions().then((r) => r.data.data),
    enabled: isAuthenticated && Boolean(user?.id),
    staleTime: 60_000,
  });

  const permissions = query.data?.permissions ?? {};
  const customRoles = query.data?.customRoles ?? [];

  const hasPermission = (key?: string): boolean => {
    if (!key) return true;
    if (user?.role === 'SUPER_ADMIN') return true;
    return Boolean(permissions[key]);
  };

  const hasAnyPermission = (keys?: readonly string[]): boolean => {
    if (!keys || keys.length === 0) return true;
    if (user?.role === 'SUPER_ADMIN') return true;
    return keys.some((k) => Boolean(permissions[k]));
  };

  const getScope = (key: string): PermissionScope | null => {
    if (user?.role === 'SUPER_ADMIN') return 'ALL';
    return permissions[key] ?? null;
  };

  return {
    permissions,
    customRoles,
    isLoading: query.isLoading,
    hasPermission,
    hasAnyPermission,
    getScope,
  };
}
