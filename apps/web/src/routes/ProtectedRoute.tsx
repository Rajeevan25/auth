import React, { Suspense } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { usePermissions } from '../hooks/usePermissions';
import { ErrorBoundary } from '../components/common/ErrorBoundary';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

interface ProtectedRouteProps {
  allowedRoles?: string[];
  requiredPermissions?: readonly string[];
  strictRoleOnly?: boolean;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  allowedRoles,
  requiredPermissions,
  strictRoleOnly = false,
}) => {
  const { isAuthenticated, isLoading, user } = useAuth();
  const { hasAnyPermission, isLoading: permsLoading } = usePermissions();
  const location = useLocation();

  const needsPermissionCheck =
    !strictRoleOnly &&
    Boolean(requiredPermissions && requiredPermissions.length > 0) &&
    Boolean(user && !allowedRoles?.includes(user.role) && user.role !== 'SUPER_ADMIN');

  if (isLoading || (isAuthenticated && needsPermissionCheck && permsLoading)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950">
        <LoadingSpinner size="lg" className="text-brand-600" />
        <p className="mt-4 text-sm text-slate-500 dark:text-slate-400 font-medium animate-pulse">
          Verifying security session...
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Force password change – block all other routes
  if (user?.mustChangePassword && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }

  if (user && ((allowedRoles && allowedRoles.length > 0) || (requiredPermissions && requiredPermissions.length > 0))) {
    const isSuperAdmin = user.role === 'SUPER_ADMIN';
    const roleAllowed = Boolean(allowedRoles && allowedRoles.includes(user.role));
    const permAllowed =
      !strictRoleOnly &&
      Boolean(requiredPermissions && requiredPermissions.length > 0) &&
      hasAnyPermission(requiredPermissions);

    if (!isSuperAdmin && !roleAllowed && !permAllowed) {
      return <Navigate to="/unauthorized" replace />;
    }
  }

  return (
    <ErrorBoundary>
      <Suspense
        fallback={
          <div className="min-h-[60vh] flex items-center justify-center">
            <LoadingSpinner size="lg" className="text-brand-600" />
          </div>
        }
      >
        <Outlet />
      </Suspense>
    </ErrorBoundary>
  );
};
