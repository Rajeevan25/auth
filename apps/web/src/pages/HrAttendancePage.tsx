import React from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  CalendarDays,
  Clock,
  LayoutDashboard,
  Settings,
} from 'lucide-react';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import {
  HrDailyLogTab,
  HrMonthlyMatrixTab,
  HrOverviewTab,
} from '../components/attendance/HrAttendanceTabs';
import {
  HrExceptionsTab,
  HrReportsTab,
  HrShiftsSettingsTab,
} from '../components/attendance/HrAttendanceAdminTabs';

type HrAttendanceTabKey =
  | 'overview'
  | 'daily'
  | 'monthly'
  | 'exceptions'
  | 'shifts'
  | 'reports';

export const HrAttendancePage: React.FC<{ defaultTab?: HrAttendanceTabKey }> = ({
  defaultTab = 'overview',
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = (searchParams.get('tab') as HrAttendanceTabKey) || defaultTab;

  const setTab = (tab: HrAttendanceTabKey) => {
    setSearchParams({ tab });
  };

  const tabs: Array<{
    key: HrAttendanceTabKey;
    label: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'daily', label: 'Daily Log', icon: Clock },
    { key: 'monthly', label: 'Monthly Matrix', icon: CalendarDays },
    { key: 'exceptions', label: 'Corrections & Overtime', icon: AlertTriangle },
    { key: 'shifts', label: 'Shifts & Settings', icon: Settings },
    { key: 'reports', label: 'Reports', icon: BarChart3 },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      <DashboardNavbar />
      <div className="flex flex-1 min-h-0">
        <Sidebar />
        <main className="flex-1 p-6 lg:p-8 overflow-y-auto">
          <div className="max-w-7xl mx-auto space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                HR Attendance Management
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Organization-wide attendance overview, daily logs, monthly muster roll, corrections, shifts, and payroll reports.
              </p>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setTab(tab.key)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-t-lg border-b-2 transition-colors whitespace-nowrap ${
                      isActive
                        ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 bg-white dark:bg-slate-900'
                        : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {activeTab === 'overview' && <HrOverviewTab />}
            {activeTab === 'daily' && <HrDailyLogTab />}
            {activeTab === 'monthly' && <HrMonthlyMatrixTab />}
            {activeTab === 'exceptions' && <HrExceptionsTab />}
            {activeTab === 'shifts' && <HrShiftsSettingsTab />}
            {activeTab === 'reports' && <HrReportsTab />}
          </div>
        </main>
      </div>
    </div>
  );
};
