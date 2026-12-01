import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  FileCheck2,
  History,
  PlusCircle,
  Send,
} from 'lucide-react';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { AttendanceTab } from '../components/timesheet/AttendanceTab';
import { MyTimesheetTab } from '../components/timesheet/MyTimesheetTab';
import { TimeEntryTab } from '../components/timesheet/TimeEntryTab';
import {
  ProjectsTasksTab,
  TimesheetCalendarTab,
  TimesheetHistoryTab,
} from '../components/timesheet/TimesheetSecondaryTabs';
import {
  ApprovalStatusTab,
  SubmitTimesheetTab,
} from '../components/timesheet/TimesheetApprovalTabs';
import { useAuth } from '../hooks/useAuth';

type TimesheetTabKey =
  | 'timesheet'
  | 'entry'
  | 'attendance'
  | 'projects'
  | 'submit'
  | 'approvals'
  | 'calendar'
  | 'history';

export const TimesheetPage: React.FC<{ defaultTab?: TimesheetTabKey }> = ({
  defaultTab = 'timesheet',
}) => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [weekStart, setWeekStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [quickLogDate, setQuickLogDate] = useState<string | undefined>(undefined);
  const canUsePersonalAttendance = user?.role !== 'SUPER_ADMIN';

  const activeTab = (searchParams.get('tab') as TimesheetTabKey) || defaultTab;
  const setTab = (tab: TimesheetTabKey) => {
    setSearchParams({ tab });
  };

  const handleQuickLogDate = (dateStr: string) => {
    setQuickLogDate(dateStr);
    setTab('entry');
  };

  const tabs: Array<{
    key: TimesheetTabKey;
    label: string;
    icon: React.FC<{ className?: string }>;
    hidden?: boolean;
  }> = [
    { key: 'timesheet', label: 'My Timesheet', icon: Clock },
    { key: 'entry', label: 'Time Entry', icon: PlusCircle },
    {
      key: 'attendance',
      label: 'Attendance',
      icon: CheckCircle2,
      hidden: !canUsePersonalAttendance,
    },
    { key: 'projects', label: 'Projects & Tasks', icon: Briefcase },
    { key: 'submit', label: 'Submit Timesheet', icon: Send },
    { key: 'approvals', label: 'Approval Status', icon: FileCheck2 },
    { key: 'calendar', label: 'Calendar', icon: Calendar },
    { key: 'history', label: 'History', icon: History },
  ];

  const visibleTabs = tabs.filter((t) => !t.hidden);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      <DashboardNavbar />
      <div className="flex flex-1 min-h-0">
        <Sidebar />
        <main className="flex-1 p-6 lg:p-8 overflow-y-auto">
          <div className="max-w-7xl mx-auto space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                Timesheet &amp; Attendance
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Track daily attendance, log project hours, submit weekly timesheets, and monitor approvals.
              </p>
            </div>

            {/* Tab Bar */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800">
              {visibleTabs.map((tab) => {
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

            {/* Tab Content */}
            {activeTab === 'timesheet' && (
              <MyTimesheetTab
                weekStart={weekStart}
                onChangeWeek={setWeekStart}
                onQuickLogDate={handleQuickLogDate}
              />
            )}

            {activeTab === 'entry' && (
              <TimeEntryTab
                initialDate={quickLogDate}
                onCreated={(savedDate) => {
                  setWeekStart(savedDate);
                }}
              />
            )}

            {activeTab === 'attendance' && canUsePersonalAttendance && <AttendanceTab />}

            {activeTab === 'projects' && <ProjectsTasksTab />}

            {activeTab === 'calendar' && <TimesheetCalendarTab />}

            {activeTab === 'history' && <TimesheetHistoryTab />}

            {activeTab === 'submit' && <SubmitTimesheetTab weekStart={weekStart} />}

            {activeTab === 'approvals' && <ApprovalStatusTab />}
          </div>
        </main>
      </div>
    </div>
  );
};
