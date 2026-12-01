import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  Calendar,
  CheckSquare,
  FileText,
  Settings,
} from 'lucide-react';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { useAuth } from '../hooks/useAuth';
import { getPendingApprovalCount } from '../lib/leave-api';
import {
  LeaveAdminSettingsTab,
  LeaveApprovalsTab,
} from '../components/leave/LeaveAdminTabs';
import {
  TeamCalendarTab,
  TeamReportsTab,
  TeamRequestsTab,
} from '../components/leave/LeaveTeamTabs';
import { RequestTimelineDrawer } from '../components/leave/RequestTimelineDrawer';

type ManageTabKey = 'approvals' | 'calendar' | 'requests' | 'reports' | 'settings';

const SETTINGS_ROLES = ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'];
const ADMIN_ONLY_ROLES = ['SUPER_ADMIN', 'ADMIN'];

export const LeaveManagementPage: React.FC<{ defaultTab?: ManageTabKey }> = ({
  defaultTab = 'approvals',
}) => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedYear, setSelectedYear] = useState(new Date().getUTCFullYear());
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);

  const activeTab = (searchParams.get('tab') as ManageTabKey) || defaultTab;
  const setTab = (tab: ManageTabKey) => setSearchParams({ tab });

  const role = user?.role ?? 'EMPLOYEE';
  const canManageSettings = SETTINGS_ROLES.includes(role);
  const isAdminOrSuperAdmin = ADMIN_ONLY_ROLES.includes(role);

  const { data: pendingCountData } = useQuery({
    queryKey: ['leave-approvals-count'],
    queryFn: () => getPendingApprovalCount().then((r) => r.data),
  });
  const pendingCount = pendingCountData?.count ?? 0;

  const tabs: Array<{
    key: ManageTabKey;
    label: string;
    icon: React.FC<{ className?: string }>;
    visible: boolean;
    badge?: number;
  }> = [
    {
      key: 'approvals',
      label: 'Approvals',
      icon: CheckSquare,
      visible: true,
      badge: pendingCount,
    },
    { key: 'calendar', label: 'Team Calendar', icon: Calendar, visible: true },
    { key: 'requests', label: 'Team Requests', icon: FileText, visible: true },
    { key: 'reports', label: 'Reports & Analytics', icon: BarChart3, visible: true },
    {
      key: 'settings',
      label: 'Settings',
      icon: Settings,
      visible: canManageSettings,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      <DashboardNavbar />
      <div className="flex flex-1 min-h-0">
        <Sidebar />
        <main className="flex-1 p-6 lg:p-8 overflow-y-auto">
          <div className="max-w-7xl mx-auto space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                  Leave Management
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Review team requests, monitor leave calendars, and configure policies.
                </p>
              </div>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                {[selectedYear - 1, selectedYear, selectedYear + 1].map((y) => (
                  <option key={y} value={y}>
                    Leave Year {y}
                  </option>
                ))}
              </select>
            </div>

            {/* Tab Bar */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800">
              {tabs
                .filter((t) => t.visible)
                .map((t) => {
                  const Icon = t.icon;
                  const isActive = activeTab === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setTab(t.key)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-t-xl text-xs font-semibold whitespace-nowrap border-b-2 transition ${
                        isActive
                          ? 'border-brand-600 text-brand-600 dark:text-brand-400 bg-white dark:bg-slate-900'
                          : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {t.label}
                      {t.badge !== undefined && t.badge > 0 && (
                        <span className="ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-red-500 text-white">
                          {t.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>

            {activeTab === 'approvals' && (
              <LeaveApprovalsTab onSelectRequest={(id) => setSelectedRequestId(id)} />
            )}

            {activeTab === 'calendar' && (
              <TeamCalendarTab onSelectRequest={(id) => setSelectedRequestId(id)} />
            )}

            {activeTab === 'requests' && (
              <TeamRequestsTab
                year={selectedYear}
                onSelectRequest={(id) => setSelectedRequestId(id)}
              />
            )}

            {activeTab === 'reports' && <TeamReportsTab year={selectedYear} />}

            {activeTab === 'settings' && canManageSettings && (
              <LeaveAdminSettingsTab isAdminOrSuperAdmin={isAdminOrSuperAdmin} />
            )}
          </div>
        </main>
      </div>

      <RequestTimelineDrawer
        requestId={selectedRequestId}
        onClose={() => setSelectedRequestId(null)}
      />
    </div>
  );
};
