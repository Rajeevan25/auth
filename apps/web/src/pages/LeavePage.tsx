import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  Calendar,
  FileText,
  LayoutDashboard,
  Plus,
  Wallet,
} from 'lucide-react';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { LeaveDashboardTab } from '../components/leave/LeaveDashboardTab';
import { ApplyLeaveTab } from '../components/leave/ApplyLeaveTab';
import {
  LeaveAnalyticsTab,
  LeaveBalancesTab,
  LeaveCalendarTab,
  LeavePoliciesTab,
  MyRequestsTab,
} from '../components/leave/LeaveSecondaryTabs';
import { RequestTimelineDrawer } from '../components/leave/RequestTimelineDrawer';

type MyLeaveTabKey =
  | 'dashboard'
  | 'apply'
  | 'requests'
  | 'balances'
  | 'calendar'
  | 'policies'
  | 'analytics';

export const LeavePage: React.FC<{ defaultTab?: MyLeaveTabKey }> = ({
  defaultTab = 'dashboard',
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedYear, setSelectedYear] = useState(new Date().getUTCFullYear());
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);

  const activeTab = (searchParams.get('tab') as MyLeaveTabKey) || defaultTab;
  const setTab = (tab: MyLeaveTabKey) => {
    setSearchParams({ tab });
  };

  const tabs: Array<{
    key: MyLeaveTabKey;
    label: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { key: 'dashboard', label: 'Leave Dashboard', icon: LayoutDashboard },
    { key: 'apply', label: 'Apply Leave', icon: Plus },
    { key: 'requests', label: 'My Requests', icon: FileText },
    { key: 'balances', label: 'Leave Balances', icon: Wallet },
    { key: 'calendar', label: 'My Calendar', icon: Calendar },
    { key: 'policies', label: 'Leave Policies', icon: BookOpen },
    { key: 'analytics', label: 'My Analytics', icon: BarChart3 },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      <DashboardNavbar />
      <div className="flex flex-1 min-h-0">
        <Sidebar />
        <main className="flex-1 p-6 lg:p-8 overflow-y-auto">
          <div className="max-w-7xl mx-auto space-y-6">
            {/* Page Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                  My Leave
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  View your entitlements, apply for leave, and track approvals in real time.
                </p>
              </div>
              <div className="flex items-center gap-3">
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
                <button
                  type="button"
                  onClick={() => setTab('apply')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700 shadow-sm transition"
                >
                  <Plus className="w-4 h-4" /> Quick Apply Leave
                </button>
              </div>
            </div>

            {/* Unified Tab Bar */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800">
              {tabs.map((t) => {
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
                  </button>
                );
              })}
            </div>

            {/* Tab Content */}
            {activeTab === 'dashboard' && (
              <LeaveDashboardTab
                year={selectedYear}
                onQuickApply={() => setTab('apply')}
                onOpenCalendar={() => setTab('calendar')}
                onSelectRequest={(id) => setSelectedRequestId(id)}
              />
            )}

            {activeTab === 'apply' && (
              <ApplyLeaveTab
                year={selectedYear}
                onSubmitted={(requestId) => {
                  setTab('requests');
                  setSelectedRequestId(requestId);
                }}
              />
            )}

            {activeTab === 'requests' && (
              <MyRequestsTab
                year={selectedYear}
                onSelectRequest={(id) => setSelectedRequestId(id)}
              />
            )}

            {activeTab === 'balances' && <LeaveBalancesTab year={selectedYear} />}

            {activeTab === 'calendar' && <LeaveCalendarTab />}

            {activeTab === 'policies' && <LeavePoliciesTab />}

            {activeTab === 'analytics' && <LeaveAnalyticsTab year={selectedYear} />}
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
