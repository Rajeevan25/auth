import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { getRoleRedirect } from '../routes/routeAccess';

export const ForbiddenPage: React.FC = () => {
  const { user } = useAuth();
  const homePath = user?.role
    ? getRoleRedirect(user.role, user.defaultRoute)
    : '/dashboard';

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-4">
      <div className="max-w-md w-full text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 shadow-sm">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-5">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
          403 Forbidden
        </p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
          Access Denied
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          You do not have permission to view this page. If you believe this is an error, contact your HR or System Administrator.
        </p>
        <Link
          to={homePath}
          className="mt-6 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to My Dashboard
        </Link>
      </div>
    </div>
  );
};
