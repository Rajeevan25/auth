import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  CreditCard,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Landmark,
  LayoutDashboard,
  Search,
  Wallet,
} from 'lucide-react';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { PayslipDocument } from '../components/payroll/PayslipDocument';
import {
  formatLkr,
  getMyAnnualSummary,
  getMyPayrollOverview,
  getMySalaryBreakdown,
  listMyPayslips,
  PayslipDto,
  PayslipPaymentStatus,
} from '../lib/payroll-api';

type MyPayrollTabKey =
  | 'overview'
  | 'payslips'
  | 'breakdown'
  | 'payments'
  | 'tax'
  | 'annual'
  | 'documents';

const fmtDate = (iso?: string | null) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const MyPayrollPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = (searchParams.get('tab') as MyPayrollTabKey) || 'overview';
  const setTab = (tab: MyPayrollTabKey) => setSearchParams({ tab });

  const currentYear = new Date().getUTCFullYear();
  const [filterYear, setFilterYear] = useState<number>(currentYear);
  const [filterMonth, setFilterMonth] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [includeHistory, setIncludeHistory] = useState(true);
  const [selectedPayslip, setSelectedPayslip] = useState<PayslipDto | null>(null);

  const overviewQuery = useQuery({
    queryKey: ['my-payroll-overview'],
    queryFn: getMyPayrollOverview,
  });

  const payslipsQuery = useQuery({
    queryKey: [
      'my-payslips',
      filterYear,
      filterMonth,
      filterStatus,
      searchTerm,
      includeHistory,
    ],
    queryFn: () =>
      listMyPayslips({
        year: filterYear,
        month: filterMonth ? Number(filterMonth) : undefined,
        paymentStatus: (filterStatus as PayslipPaymentStatus) || undefined,
        search: searchTerm || undefined,
        includeHistory,
      }),
  });

  const salaryQuery = useQuery({
    queryKey: ['my-salary-breakdown'],
    queryFn: getMySalaryBreakdown,
  });

  const annualQuery = useQuery({
    queryKey: ['my-annual-summary', filterYear],
    queryFn: () => getMyAnnualSummary(filterYear),
  });

  const tabs: Array<{
    key: MyPayrollTabKey;
    label: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'payslips', label: 'My Payslips', icon: FileText },
    { key: 'breakdown', label: 'Salary Breakdown', icon: Wallet },
    { key: 'payments', label: 'Payment History', icon: CreditCard },
    { key: 'tax', label: 'Tax & Statutory', icon: Landmark },
    { key: 'annual', label: 'Annual Summary', icon: BarChart3 },
    { key: 'documents', label: 'Payroll Documents', icon: FolderOpen },
  ];

  const overview = overviewQuery.data;
  const payslips = payslipsQuery.data ?? [];
  const salaryData = salaryQuery.data;
  const annual = annualQuery.data;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      <DashboardNavbar />
      <div className="flex flex-1">
        <Sidebar />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          <div className="max-w-7xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                  My Space — Payroll & Payslips
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  View your salary structure, monthly payslips, tax & EPF/ETF details, and annual summaries.
                </p>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-slate-200 dark:border-slate-800 print:hidden">
              {tabs.map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.key;
                return (
                  <button
                    key={t.key}
                    onClick={() => setTab(t.key)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* ── TAB 1: OVERVIEW ─────────────────────────────────────────── */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="text-xs text-slate-500 dark:text-slate-400">Current Monthly Gross</div>
                    <div className="text-xl font-bold text-slate-900 dark:text-white mt-1">
                      {formatLkr(overview?.currentMonthlyGross)}
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      Status: <span className="font-medium">{overview?.currentPayrollStatus || '—'}</span>
                    </div>
                  </div>
                  <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="text-xs text-slate-500 dark:text-slate-400">Latest Net Salary</div>
                    <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                      {formatLkr(overview?.latestNetSalary)}
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      Paid: {fmtDate(overview?.latestPaymentDate)}
                    </div>
                  </div>
                  <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="text-xs text-slate-500 dark:text-slate-400">Latest Allowances / Deductions</div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                      + {formatLkr(overview?.totalAllowances)}
                    </div>
                    <div className="text-sm font-semibold text-rose-600 dark:text-rose-400">
                      - {formatLkr(overview?.totalDeductions)}
                    </div>
                  </div>
                  <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="text-xs text-slate-500 dark:text-slate-400">YTD Earnings / Deductions</div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                      Earned: {formatLkr(overview?.ytdEarnings)}
                    </div>
                    <div className="text-sm font-semibold text-rose-600 dark:text-rose-400">
                      Deducted: {formatLkr(overview?.ytdDeductions)}
                    </div>
                  </div>
                </div>

                {overview?.latestPayslip ? (
                  <PayslipDocument payslip={overview.latestPayslip} />
                ) : (
                  <div className="p-8 text-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500">
                    No published payslips yet. Once HR finalizes and publishes a payroll run, your latest payslip will appear here.
                  </div>
                )}
              </div>
            )}

            {/* ── TAB 2: MY PAYSLIPS ──────────────────────────────────────── */}
            {activeTab === 'payslips' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search payslip no. or reissue note..."
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-slate-900 dark:text-white"
                    />
                  </div>
                  <select
                    value={filterYear}
                    onChange={(e) => setFilterYear(Number(e.target.value))}
                    className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    {[currentYear, currentYear - 1, currentYear - 2].map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                  <select
                    value={filterMonth}
                    onChange={(e) => setFilterMonth(e.target.value)}
                    className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="">All Months</option>
                    {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                      <option key={m} value={m}>
                        {new Date(Date.UTC(2026, m - 1, 1)).toLocaleString('en-US', { month: 'long' })}
                      </option>
                    ))}
                  </select>
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  >
                    <option value="">All Statuses</option>
                    <option value="PAID">Paid</option>
                    <option value="PENDING">Pending</option>
                    <option value="PROCESSING">Processing</option>
                  </select>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={includeHistory}
                      onChange={(e) => setIncludeHistory(e.target.checked)}
                    />
                    Include version history
                  </label>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Payslip No</th>
                        <th className="px-4 py-3">Period</th>
                        <th className="px-4 py-3">Version</th>
                        <th className="px-4 py-3">Gross</th>
                        <th className="px-4 py-3">Deductions</th>
                        <th className="px-4 py-3">Net Salary</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {payslips.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                            No payslips found matching your filters.
                          </td>
                        </tr>
                      ) : (
                        payslips.map((p) => (
                          <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="px-4 py-3 font-mono font-medium">{p.payslipNumber}</td>
                            <td className="px-4 py-3">
                              {p.payrollRun
                                ? `${fmtDate(p.payrollRun.periodStart)} – ${fmtDate(p.payrollRun.periodEnd)}`
                                : '—'}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`px-2 py-0.5 text-xs rounded-full ${
                                  p.version > 1
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
                                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                              >
                                v{p.version} {p.isLatestVersion ? '(Latest)' : '(Superseded)'}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-mono">{formatLkr(p.grossEarnings)}</td>
                            <td className="px-4 py-3 font-mono text-rose-600">{formatLkr(p.totalDeductions)}</td>
                            <td className="px-4 py-3 font-mono font-semibold text-emerald-600">
                              {formatLkr(p.netSalary)}
                            </td>
                            <td className="px-4 py-3">{p.paymentStatus}</td>
                            <td className="px-4 py-3 text-right">
                              <button
                                onClick={() => setSelectedPayslip(p)}
                                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                              >
                                View / PDF
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {selectedPayslip && (
                  <PayslipDocument
                    payslip={selectedPayslip}
                    onClose={() => setSelectedPayslip(null)}
                  />
                )}
              </div>
            )}

            {/* ── TAB 3: SALARY BREAKDOWN ─────────────────────────────────── */}
            {activeTab === 'breakdown' && (
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
                {salaryData?.structure ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                      <div>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                          Active Salary Structure ({salaryData.structure.structureType})
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Effective From: {fmtDate(salaryData.structure.effectiveFrom)} • Grade:{' '}
                          {salaryData.structure.grade?.name || '—'} • Band:{' '}
                          {salaryData.structure.band?.name || '—'}
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-slate-500">Monthly Gross</div>
                        <div className="text-xl font-bold text-indigo-600 dark:text-indigo-400">
                          {formatLkr(salaryData.structure.grossSalary)}
                        </div>
                      </div>
                    </div>

                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      <div className="flex justify-between py-2.5 font-medium">
                        <span>Basic Salary (EPF/ETF Liable)</span>
                        <span className="font-mono">{formatLkr(salaryData.structure.basicSalary)}</span>
                      </div>
                      {salaryData.structure.items.map((item) => (
                        <div key={item.id} className="flex justify-between py-2.5 text-sm">
                          <span>
                            {item.component.name}{' '}
                            <span className="text-xs text-slate-400">
                              ({item.component.category})
                            </span>
                          </span>
                          <span className="font-mono">{formatLkr(item.amount)}</span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-slate-500">
                    No active salary structure assigned yet. Contact HR for details.
                  </p>
                )}
              </div>
            )}

            {/* ── TAB 4: PAYMENT HISTORY ──────────────────────────────────── */}
            {activeTab === 'payments' && (
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Payment Date</th>
                      <th className="px-4 py-3">Payslip No</th>
                      <th className="px-4 py-3">Method</th>
                      <th className="px-4 py-3">Bank Ref (Masked)</th>
                      <th className="px-4 py-3">Net Amount</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {payslips.filter((p) => p.isLatestVersion).map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3">{fmtDate(p.payrollRun?.paymentDate)}</td>
                        <td className="px-4 py-3 font-mono">{p.payslipNumber}</td>
                        <td className="px-4 py-3">{salaryData?.profile?.paymentMethod || 'BANK_TRANSFER'}</td>
                        <td className="px-4 py-3 font-mono">{p.maskedBankAccount || '—'}</td>
                        <td className="px-4 py-3 font-mono font-semibold">{formatLkr(p.netSalary)}</td>
                        <td className="px-4 py-3">{p.paymentStatus}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* ── TAB 5: TAX & STATUTORY DETAILS ──────────────────────────── */}
            {activeTab === 'tax' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                  <h3 className="font-bold text-slate-900 dark:text-white">Tax & EPF/ETF Profile</h3>
                  <div className="text-sm space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Tax Status</span>
                      <span className="font-medium">{salaryData?.profile?.taxStatus || 'RESIDENT_PRIMARY'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">TIN (Tax ID)</span>
                      <span className="font-mono">{salaryData?.profile?.taxIdentificationNumber || '—'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">EPF Member No</span>
                      <span className="font-mono">{salaryData?.profile?.statutoryNumber || '—'}</span>
                    </div>
                  </div>
                </div>
                <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                  <h3 className="font-bold text-slate-900 dark:text-white">
                    {filterYear} Statutory Summary (LKR)
                  </h3>
                  <div className="text-sm space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Employee EPF (8%) YTD</span>
                      <span className="font-mono font-semibold">{formatLkr(annual?.totalEmployeeEpf)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">APIT / PAYE Tax YTD</span>
                      <span className="font-mono font-semibold">{formatLkr(annual?.totalApitTax)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Employer EPF (12%) + ETF (3%) YTD</span>
                      <span className="font-mono font-semibold">{formatLkr(annual?.totalEmployerContributions)}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── TAB 6: ANNUAL SALARY SUMMARY ────────────────────────────── */}
            {activeTab === 'annual' && (
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    Annual Salary Summary — {filterYear}
                  </h3>
                  <select
                    value={filterYear}
                    onChange={(e) => setFilterYear(Number(e.target.value))}
                    className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                  >
                    {[currentYear, currentYear - 1, currentYear - 2].map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                  <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                    <div className="text-xs text-slate-500">Total Basic</div>
                    <div className="font-bold font-mono mt-1">{formatLkr(annual?.totalBasic)}</div>
                  </div>
                  <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                    <div className="text-xs text-slate-500">Total Allowances + OT + Bonus</div>
                    <div className="font-bold font-mono mt-1">
                      {formatLkr((annual?.totalAllowances ?? 0) + (annual?.totalOvertime ?? 0) + (annual?.totalBonus ?? 0))}
                    </div>
                  </div>
                  <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                    <div className="text-xs text-slate-500">Total Deductions</div>
                    <div className="font-bold font-mono text-rose-600 mt-1">{formatLkr(annual?.totalDeductions)}</div>
                  </div>
                  <div className="p-4 rounded-lg bg-indigo-50 dark:bg-indigo-950/40">
                    <div className="text-xs text-indigo-600">Total Net Pay ({annual?.monthsCount ?? 0} runs)</div>
                    <div className="font-bold font-mono text-indigo-700 dark:text-indigo-300 mt-1">
                      {formatLkr(annual?.totalNet)}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── TAB 7: PAYROLL DOCUMENTS ────────────────────────────────── */}
            {activeTab === 'documents' && (
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 space-y-3">
                <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-indigo-600" />
                  Downloadable Payslips & Statements
                </h3>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {payslips.map((p) => (
                    <div key={p.id} className="flex items-center justify-between py-3 text-sm">
                      <div>
                        <div className="font-medium">
                          {p.payslipNumber} (v{p.version})
                        </div>
                        <div className="text-xs text-slate-500">
                          Published: {fmtDate(p.publishedAt)} {p.reissueReason ? `• ${p.reissueReason}` : ''}
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setSelectedPayslip(p);
                          setTab('payslips');
                        }}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        Open PDF View
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
