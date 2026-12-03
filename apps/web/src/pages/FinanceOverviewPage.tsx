import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CreditCard,
  DollarSign,
  FileText,
  Landmark,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { getFinanceOverview } from '../lib/finance-overview-api';

const formatLkr = (v: number) =>
  new Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR', maximumFractionDigits: 0 }).format(
    v,
  );

export const FinanceOverviewPage: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['finance-overview'],
    queryFn: getFinanceOverview,
  });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <DashboardNavbar onToggleSidebar={() => setIsSidebarOpen((p) => !p)} />

      <div className="flex flex-1">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                Finance Management Overview
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Financial control centre separating Accrual Revenue, Operating Expenses, Cash Flow, Profit, AP &amp; AR.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/finance/budgets"
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
              >
                Budgets &amp; Cost Centres
              </Link>
              <Link
                to="/finance/expenses"
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
              >
                Expense Queue
              </Link>
            </div>
          </div>

          {isLoading || !data ? (
            <div className="py-20 flex justify-center">
              <LoadingSpinner size="lg" />
            </div>
          ) : (
            <>
              {/* Financial Summary KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <FinKpi
                  label="Cash & Bank Balances"
                  value={formatLkr(data.summary.totalCashAndBank)}
                  sub={`Collected: ${formatLkr(data.summary.cashCollectedFromCustomers)}`}
                  icon={Landmark}
                />
                <FinKpi
                  label="Total Revenue (Accrual)"
                  value={formatLkr(data.summary.totalRevenue)}
                  sub={`AR Outstanding: ${formatLkr(data.summary.accountsReceivable)}`}
                  icon={TrendingUp}
                />
                <FinKpi
                  label="Operating Expenses (Accrual)"
                  value={formatLkr(data.summary.totalOperatingExpenses)}
                  sub={`AP Owed: ${formatLkr(data.summary.accountsPayable)}`}
                  icon={TrendingDown}
                />
                <FinKpi
                  label="Net Profit / (Loss)"
                  value={formatLkr(data.summary.netProfit)}
                  sub={`Payroll Cost: ${formatLkr(data.summary.latestPayrollCost)}`}
                  icon={DollarSign}
                />
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <MiniStat label="Pending Expense Claims" value={data.summary.pendingExpenseApprovalsCount} to="/finance/expenses" icon={FileText} />
                <MiniStat label="Unpaid Vendor Invoices" value={data.summary.unpaidVendorInvoicesCount} to="/finance/vendors" icon={Building2} />
                <MiniStat label="Monthly Recurring Spend" value={formatLkr(data.summary.monthlyRecurringTotal)} to="/finance/recurring" icon={CreditCard} />
                <MiniStat label="Overspending Budgets" value={data.summary.overspendingCount} to="/finance/budgets" icon={Wallet} />
              </div>

              {/* Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
                    Department Budgets: Actual vs. Committed vs. Available (LKR)
                  </h2>
                  <p className="text-xs text-slate-500 mb-3">
                    Committed funds are reserved by approved POs before invoice posting.
                  </p>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={data.charts.budgetComparison}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                      <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="actual" name="Actual" stackId="a" fill="#6366f1" />
                      <Bar dataKey="committed" name="Committed" stackId="a" fill="#f59e0b" />
                      <Bar dataKey="available" name="Available" stackId="a" fill="#10b981" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
                    Operating Expense Breakdown (LKR)
                  </h2>
                  <p className="text-xs text-slate-500 mb-3">
                    Includes company expenses, vendor procurement, employee claims &amp; payroll.
                  </p>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={data.charts.expenseBreakdown} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                      <XAxis type="number" tick={{ fontSize: 11 }} />
                      <YAxis dataKey="category" type="category" width={140} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="amount" name="Amount (LKR)" fill="#06b6d4" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Upcoming Financial Obligations */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2 mb-3">
                  <AlertCircle className="w-4 h-4 text-amber-500" />
                  Upcoming Financial Obligations (AP &amp; Unpaid Expenses)
                </h2>
                {data.upcomingObligations.length === 0 ? (
                  <p className="text-xs text-slate-500">No unpaid obligations.</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.upcomingObligations.map((ob) => (
                      <div key={ob.id} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {ob.title}
                          </span>
                          <span className="ml-2 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {ob.type} • {ob.status}
                          </span>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {formatLkr(ob.amount)}
                          </div>
                          <div className="text-slate-500">
                            Due: {String(ob.dueDate).slice(0, 10)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
};

const FinKpi: React.FC<{
  label: string;
  value: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
}> = ({ label, value, sub, icon: Icon }) => (
  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
    <div className="flex items-center justify-between mb-1">
      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
      <Icon className="w-4 h-4 text-indigo-500" />
    </div>
    <div className="text-xl font-bold text-slate-900 dark:text-white">{value}</div>
    <div className="text-xs text-slate-500 mt-0.5">{sub}</div>
  </div>
);

const MiniStat: React.FC<{
  label: string;
  value: string | number;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
}> = ({ label, value, to, icon: Icon }) => (
  <Link
    to={to}
    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 hover:border-indigo-400 transition-colors flex items-center justify-between"
  >
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-base font-bold text-slate-900 dark:text-white">{value}</div>
    </div>
    <div className="flex items-center gap-1 text-indigo-500">
      <Icon className="w-4 h-4" />
      <ArrowRight className="w-3.5 h-3.5" />
    </div>
  </Link>
);
