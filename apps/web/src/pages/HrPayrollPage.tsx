import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  CalendarCheck,
  CheckCircle2,
  Clock,
  CreditCard,
  DollarSign,
  FileText,
  Landmark,
  Layers,
  LayoutDashboard,
  Play,
  Plus,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import {
  ComponentsCatalogTab,
  EmployeesSalaryTab,
  HrPayslipsTab,
  IntegrationReviewTab,
  PaymentsTab,
  PayrollSettingsTab,
  ReportsTab,
  TaxAndStatutoryTab,
} from '../components/payroll/HrPayrollSecondaryTabs';
import {
  createPayrollRun,
  formatLkr,
  listPayrollRuns,
  PayrollFrequency,
  transitionPayrollRun,
} from '../lib/payroll-api';

export type HrPayrollTabKey =
  | 'overview'
  | 'runs'
  | 'salaries'
  | 'components'
  | 'allowances'
  | 'deductions'
  | 'leave'
  | 'attendance'
  | 'overtime'
  | 'approvals'
  | 'payslips'
  | 'payments'
  | 'tax'
  | 'reports'
  | 'settings';

export const HrPayrollPage: React.FC<{ defaultTab?: HrPayrollTabKey }> = ({
  defaultTab = 'overview',
}) => {
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = (searchParams.get('tab') as HrPayrollTabKey) || defaultTab;
  const setTab = (tab: HrPayrollTabKey) => setSearchParams({ tab });

  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const [frequency, setFrequency] = useState<PayrollFrequency>('MONTHLY');
  const [periodStart, setPeriodStart] = useState(`${y}-${m}-01`);
  const [periodEnd, setPeriodEnd] = useState(`${y}-${m}-28`);
  const [leaveCutoffDate, setLeaveCutoffDate] = useState(`${y}-${m}-25`);
  const [paymentDate, setPaymentDate] = useState(`${y}-${m}-28`);
  const [actionError, setActionError] = useState<string | null>(null);

  const runsQuery = useQuery({
    queryKey: ['hr-payroll-runs'],
    queryFn: () => listPayrollRuns(),
  });
  const runs = runsQuery.data ?? [];

  const createRunMut = useMutation({
    mutationFn: () =>
      createPayrollRun({ frequency, periodStart, periodEnd, leaveCutoffDate, paymentDate }),
    onSuccess: () => {
      setActionError(null);
      qc.invalidateQueries({ queryKey: ['hr-payroll-runs'] });
    },
    onError: (err: any) => setActionError(err?.response?.data?.message || 'Failed to create run'),
  });

  const transitionMut = useMutation({
    mutationFn: ({ id, action }: { id: string; action: any }) => transitionPayrollRun(id, action),
    onSuccess: () => {
      setActionError(null);
      qc.invalidateQueries({ queryKey: ['hr-payroll-runs'] });
    },
    onError: (err: any) => setActionError(err?.response?.data?.message || 'Action failed'),
  });

  const tabs: Array<{ key: HrPayrollTabKey; label: string; icon: React.FC<{ className?: string }> }> = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'runs', label: 'Payroll Runs', icon: Play },
    { key: 'salaries', label: 'Employees Salary', icon: Users },
    { key: 'components', label: 'Salary Components', icon: Layers },
    { key: 'allowances', label: 'Allowances & Benefits', icon: Plus },
    { key: 'deductions', label: 'Deductions', icon: DollarSign },
    { key: 'leave', label: 'Leave Integration', icon: CalendarCheck },
    { key: 'attendance', label: 'Attendance Integration', icon: Clock },
    { key: 'overtime', label: 'Overtime', icon: Clock },
    { key: 'approvals', label: 'Payroll Approvals', icon: ShieldCheck },
    { key: 'payslips', label: 'Payslips', icon: FileText },
    { key: 'payments', label: 'Payments', icon: CreditCard },
    { key: 'tax', label: 'Tax & Statutory', icon: Landmark },
    { key: 'reports', label: 'Reports', icon: BarChart3 },
    { key: 'settings', label: 'Settings', icon: Settings },
  ];

  const latestRun = runs[0];
  const pendingApprovals = runs.filter((r: any) => r.status === 'PENDING_APPROVAL');

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      <DashboardNavbar />
      <div className="flex flex-1">
        <Sidebar />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          <div className="max-w-7xl mx-auto space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                HR & Finance — Payroll Management
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Process payroll runs, manage salary structures, integrate leave & attendance, and reconcile Sri Lanka EPF/ETF & APIT.
              </p>
            </div>

            {actionError && (
              <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-300">
                {actionError}
              </div>
            )}

            {/* 15 Tabs (wraps cleanly onto next row without horizontal scroll) */}
            <div className="flex flex-wrap items-center gap-1.5 pb-3 border-b border-slate-200 dark:border-slate-800">
              {tabs.map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.key;
                return (
                  <button
                    key={t.key}
                    onClick={() => setTab(t.key)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* TAB 1: OVERVIEW */}
            {activeTab === 'overview' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="text-xs text-slate-500">Latest Payroll Run</div>
                  <div className="text-lg font-bold mt-1">{latestRun?.runCode || 'None'}</div>
                  <div className="text-xs text-indigo-600 mt-1">{latestRun?.status || '—'}</div>
                </div>
                <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="text-xs text-slate-500">Latest Gross Payroll</div>
                  <div className="text-lg font-bold font-mono mt-1">{formatLkr(latestRun?.totalGross)}</div>
                  <div className="text-xs text-slate-500 mt-1">{latestRun?.totalEmployees ?? 0} employees</div>
                </div>
                <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="text-xs text-slate-500">Latest Net Payable</div>
                  <div className="text-lg font-bold font-mono text-emerald-600 mt-1">
                    {formatLkr(latestRun?.totalNet)}
                  </div>
                </div>
                <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="text-xs text-slate-500">Pending Approvals</div>
                  <div className="text-lg font-bold text-amber-600 mt-1">{pendingApprovals.length}</div>
                </div>
              </div>
            )}

            {/* TAB 2: PAYROLL RUNS */}
            {activeTab === 'runs' && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-end gap-3">
                  <div>
                    <span className="text-xs text-slate-500 block">Frequency</span>
                    <select
                      value={frequency}
                      onChange={(e) => setFrequency(e.target.value as PayrollFrequency)}
                      className="mt-1 px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                    >
                      <option value="MONTHLY">Monthly</option>
                      <option value="WEEKLY">Weekly</option>
                      <option value="BIWEEKLY">Biweekly</option>
                    </select>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Period Start</span>
                    <input type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} className="mt-1 px-2.5 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Period End</span>
                    <input type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} className="mt-1 px-2.5 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Leave Cutoff</span>
                    <input type="date" value={leaveCutoffDate} onChange={(e) => setLeaveCutoffDate(e.target.value)} className="mt-1 px-2.5 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Payment Date</span>
                    <input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className="mt-1 px-2.5 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent" />
                  </div>
                  <button
                    onClick={() => createRunMut.mutate()}
                    disabled={createRunMut.isPending}
                    className="px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                  >
                    + Create Payroll Run
                  </button>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Run Code</th>
                        <th className="px-4 py-3">Period</th>
                        <th className="px-4 py-3">Employees</th>
                        <th className="px-4 py-3">Gross</th>
                        <th className="px-4 py-3">Net</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Workflow Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {runs.map((r: any) => (
                        <tr key={r.id}>
                          <td className="px-4 py-3 font-mono font-medium">{r.runCode}</td>
                          <td className="px-4 py-3">
                            {r.periodStart.slice(0, 10)} → {r.periodEnd.slice(0, 10)}
                          </td>
                          <td className="px-4 py-3">{r.totalEmployees}</td>
                          <td className="px-4 py-3 font-mono">{formatLkr(r.totalGross)}</td>
                          <td className="px-4 py-3 font-mono font-semibold">{formatLkr(r.totalNet)}</td>
                          <td className="px-4 py-3 font-medium">{r.status}</td>
                          <td className="px-4 py-3 text-right space-x-2">
                            {(r.status === 'DRAFT' || r.status === 'UNDER_REVIEW') && (
                              <button
                                onClick={() => transitionMut.mutate({ id: r.id, action: 'calculate' })}
                                className="px-2.5 py-1 text-xs rounded-lg bg-indigo-600 text-white"
                              >
                                Calculate
                              </button>
                            )}
                            {r.status === 'UNDER_REVIEW' && (
                              <button
                                onClick={() => transitionMut.mutate({ id: r.id, action: 'submit-approval' })}
                                className="px-2.5 py-1 text-xs rounded-lg bg-amber-600 text-white"
                              >
                                Submit Approval
                              </button>
                            )}
                            {r.status === 'PAID' && (
                              <button
                                onClick={() => transitionMut.mutate({ id: r.id, action: 'finalize' })}
                                className="px-2.5 py-1 text-xs rounded-lg bg-emerald-600 text-white"
                              >
                                Finalize & Publish
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === 'salaries' && <EmployeesSalaryTab />}
            {activeTab === 'components' && <ComponentsCatalogTab />}
            {activeTab === 'allowances' && <ComponentsCatalogTab categoryFilter="EARNING" />}
            {activeTab === 'deductions' && <ComponentsCatalogTab categoryFilter="DEDUCTION" />}
            {activeTab === 'leave' && <IntegrationReviewTab mode="leave" />}
            {activeTab === 'attendance' && <IntegrationReviewTab mode="attendance" />}
            {activeTab === 'overtime' && <IntegrationReviewTab mode="overtime" />}

            {/* TAB 10: PAYROLL APPROVALS */}
            {activeTab === 'approvals' && (
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-indigo-600" />
                  Payroll Approval Queue (Segregation of Duties Enforced)
                </h3>
                {pendingApprovals.length === 0 ? (
                  <p className="text-sm text-slate-500">No payroll runs awaiting approval.</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {pendingApprovals.map((r: any) => (
                      <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <div className="font-mono font-semibold">{r.runCode}</div>
                          <div className="text-xs text-slate-500">
                            {r.totalEmployees} employees • Gross {formatLkr(r.totalGross)} • Net{' '}
                            {formatLkr(r.totalNet)}
                          </div>
                        </div>
                        <div className="space-x-2">
                          <button
                            onClick={() => transitionMut.mutate({ id: r.id, action: 'return' })}
                            className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
                          >
                            Return
                          </button>
                          <button
                            onClick={() => transitionMut.mutate({ id: r.id, action: 'approve' })}
                            className="px-3 py-1.5 text-xs rounded-lg bg-emerald-600 text-white"
                          >
                            Approve Run
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'payslips' && <HrPayslipsTab runs={runs} />}
            {activeTab === 'payments' && <PaymentsTab runs={runs} />}
            {activeTab === 'tax' && <TaxAndStatutoryTab runs={runs} />}
            {activeTab === 'reports' && <ReportsTab />}
            {activeTab === 'settings' && <PayrollSettingsTab />}
          </div>
        </main>
      </div>
    </div>
  );
};
