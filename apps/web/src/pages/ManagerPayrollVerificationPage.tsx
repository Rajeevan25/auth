import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { getManagerVerificationSummary } from '../lib/payroll-api';

export const ManagerPayrollVerificationPage: React.FC = () => {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const [periodStart, setPeriodStart] = useState(`${y}-${m}-01`);
  const [periodEnd, setPeriodEnd] = useState(`${y}-${m}-28`);

  const { data, isLoading } = useQuery({
    queryKey: ['manager-payroll-verification', periodStart, periodEnd],
    queryFn: () => getManagerVerificationSummary({ periodStart, periodEnd }),
  });

  const employees = data?.employees ?? [];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      <DashboardNavbar />
      <div className="flex flex-1">
        <Sidebar />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          <div className="max-w-6xl mx-auto space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-6 h-6 text-indigo-600" />
                Team Payroll Verification (Attendance, Leave & Overtime)
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Verify your direct reports&apos; leave days, absences, and approved overtime before HR locks the payroll run. Salary figures are kept confidential.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <label className="text-xs text-slate-500">
                Period Start
                <input
                  type="date"
                  value={periodStart}
                  onChange={(e) => setPeriodStart(e.target.value)}
                  className="ml-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                />
              </label>
              <label className="text-xs text-slate-500">
                Period End
                <input
                  type="date"
                  value={periodEnd}
                  onChange={(e) => setPeriodEnd(e.target.value)}
                  className="ml-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
                />
              </label>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Working Days</th>
                    <th className="px-4 py-3">Paid Leave</th>
                    <th className="px-4 py-3">Unpaid Leave</th>
                    <th className="px-4 py-3">Unexcused Absent</th>
                    <th className="px-4 py-3">Approved OT (hrs)</th>
                    <th className="px-4 py-3">Pending OT (hrs)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {isLoading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                        Loading team verification summary...
                      </td>
                    </tr>
                  ) : employees.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                        No direct reports found for this period.
                      </td>
                    </tr>
                  ) : (
                    employees.map((emp: any) => (
                      <tr key={emp.userId}>
                        <td className="px-4 py-3 font-medium">{emp.name}</td>
                        <td className="px-4 py-3">{emp.workingDaysInPeriod}</td>
                        <td className="px-4 py-3">{emp.paidLeaveDays}</td>
                        <td className="px-4 py-3 text-rose-600 font-semibold">{emp.unpaidLeaveDays}</td>
                        <td className="px-4 py-3 text-rose-600 font-semibold">{emp.unexcusedAbsentDays}</td>
                        <td className="px-4 py-3 font-mono text-emerald-600">
                          {(emp.approvedOvertimeMinutes / 60).toFixed(2)}
                        </td>
                        <td className="px-4 py-3 font-mono text-amber-600">
                          {(emp.pendingOvertimeMinutes / 60).toFixed(2)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};
