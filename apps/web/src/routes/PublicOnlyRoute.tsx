import React from 'react';
import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { resolvePostLoginRedirect } from './routeAccess';

export const PublicOnlyRoute: React.FC = () => {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950">
        <LoadingSpinner size="lg" className="text-brand-600" />
      </div>
    );
  }

  if (isAuthenticated && user) {
    const stateFrom = (location.state as { from?: { pathname?: string } })?.from?.pathname;
    const queryFrom = searchParams.get('from');
    const destination = resolvePostLoginRedirect(
      stateFrom ?? queryFrom,
      user.role,
      user.defaultRoute,
    );
    return <Navigate to={destination} replace />;
  }

  return <Outlet />;
};

