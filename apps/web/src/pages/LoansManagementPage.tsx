import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banknote, CalendarCheck2 } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { TabbedPage } from '../components/common/TabbedPage';
import {
  disburseLoan,
  generateLoanPayrollDeductions,
  getLoansOverview,
  listLoanAccounts,
  listLoanApplications,
  listLoanProducts,
  LoanAccountItem,
  LoanApplicationItem,
  LoanProductItem,
} from '../lib/loans-api';

export const LoansManagementPage: React.FC = () => {
  const qc = useQueryClient();
  const [disburseApp, setDisburseApp] = useState<LoanApplicationItem | null>(null);
  const [disburseRef, setDisburseRef] = useState('');
  const [firstDueDate, setFirstDueDate] = useState(new Date().toISOString().slice(0, 10));

  const { data: overview } = useQuery<Record<string, number>>({
    queryKey: ['loans-overview'],
    queryFn: () => getLoansOverview().then((r) => r.data.data),
  });

  const { data: products = [] } = useQuery<LoanProductItem[]>({
    queryKey: ['loan-products'],
    queryFn: () => listLoanProducts().then((r) => r.data.data),
  });

  const { data: applications = [] } = useQuery<LoanApplicationItem[]>({
    queryKey: ['loan-applications'],
    queryFn: () => listLoanApplications().then((r) => r.data.data),
  });

  const { data: accounts = [] } = useQuery<LoanAccountItem[]>({
    queryKey: ['loan-accounts'],
    queryFn: () => listLoanAccounts().then((r) => r.data.data),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['loans-overview'] });
    qc.invalidateQueries({ queryKey: ['loan-applications'] });
    qc.invalidateQueries({ queryKey: ['loan-accounts'] });
  };

  const disburseMutation = useMutation({
    mutationFn: () =>
      disburseLoan(disburseApp!.id, {
        disbursementRef: disburseRef,
        firstDueDate,
      }),
    onSuccess: () => {
      setDisburseApp(null);
      setDisburseRef('');
      invalidate();
    },
  });

  const genDeductionsMutation = useMutation({
    mutationFn: () => {
      const now = new Date();
      const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);
      return generateLoanPayrollDeductions(start, end);
    },
  });

  const renderAppsTable = (rows: LoanApplicationItem[]) => (
    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <table className="w-full text-left text-xs">
        <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[11px]">
          <tr>
            <th className="px-4 py-3">App #</th>
            <th className="px-4 py-3">Employee</th>
            <th className="px-4 py-3">Product</th>
            <th className="px-4 py-3">Amount</th>
            <th className="px-4 py-3">Installments</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map((a) => (
            <tr key={a.id}>
              <td className="px-4 py-3 font-mono font-semibold">{a.applicationNumber}</td>
              <td className="px-4 py-3 font-semibold">{a.employee?.name ?? a.employeeId}</td>
              <td className="px-4 py-3">{a.product.name}</td>
              <td className="px-4 py-3 font-mono">{a.requestedAmount}</td>
              <td className="px-4 py-3">{a.installments}</td>
              <td className="px-4 py-3">{a.status}</td>
              <td className="px-4 py-3 text-right">
                {a.status === 'APPROVED' && (
                  <button
                    type="button"
                    onClick={() => setDisburseApp(a)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold"
                  >
                    <Banknote className="w-3 h-3" /> Disburse
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <AppPageShell>
      <TabbedPage
        title="Loans & Salary Advances"
        subtitle="Configurable loan products, approval workflows, disbursements, repayment schedules, and payroll recovery."
        actions={
          <button
            type="button"
            onClick={() => genDeductionsMutation.mutate()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
          >
            <CalendarCheck2 className="w-4 h-4" />
            {genDeductionsMutation.isPending ? 'Generating...' : 'Generate This Month Payroll Deductions'}
          </button>
        }
        tabs={[
          {
            key: 'overview',
            label: 'Overview',
            render: () => (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                {[
                  { label: 'Active Loans', value: overview?.activeAccounts ?? 0 },
                  { label: 'Pending Requests', value: overview?.pendingApplications ?? 0 },
                  { label: 'Total Disbursed', value: `LKR ${overview?.totalPrincipalDisbursed ?? 0}` },
                  { label: 'Total Outstanding', value: `LKR ${overview?.totalOutstanding ?? 0}` },
                ].map((c) => (
                  <div
                    key={c.label}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
                  >
                    <div className="text-xs text-slate-500">{c.label}</div>
                    <div className="text-2xl font-bold mt-2">{c.value}</div>
                  </div>
                ))}
              </div>
            ),
          },
          {
            key: 'requests',
            label: 'Loan Requests',
            render: () =>
              renderAppsTable(
                applications.filter((a) => a.product.category !== 'SALARY_ADVANCE'),
              ),
          },
          {
            key: 'advances',
            label: 'Salary Advances',
            render: () =>
              renderAppsTable(
                applications.filter((a) => a.product.category === 'SALARY_ADVANCE'),
              ),
          },
          {
            key: 'products',
            label: 'Loan Products',
            render: () => (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {products.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs space-y-1"
                  >
                    <div className="font-bold text-sm">{p.name}</div>
                    <div className="text-slate-500">
                      {p.category} · {p.interestMethod} ({p.annualInterestRate}% p.a.)
                    </div>
                    <div className="text-slate-500">
                      Limit: {p.minAmount} – {p.maxAmount} · Max {p.maxInstallments} months
                    </div>
                  </div>
                ))}
              </div>
            ),
          },
          {
            key: 'disbursements',
            label: 'Disbursements',
            render: () =>
              renderAppsTable(applications.filter((a) => a.status === 'APPROVED')),
          },
          {
            key: 'balances',
            label: 'Outstanding Balances',
            badge: accounts.length,
            render: () => (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[11px]">
                    <tr>
                      <th className="px-4 py-3">Account #</th>
                      <th className="px-4 py-3">Employee</th>
                      <th className="px-4 py-3">Product</th>
                      <th className="px-4 py-3">Principal</th>
                      <th className="px-4 py-3">Monthly EMI</th>
                      <th className="px-4 py-3">Outstanding</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {accounts.map((acc) => (
                      <tr key={acc.id}>
                        <td className="px-4 py-3 font-mono font-semibold">{acc.accountNumber}</td>
                        <td className="px-4 py-3 font-semibold">{acc.employee?.name ?? acc.employeeId}</td>
                        <td className="px-4 py-3">{acc.product.name}</td>
                        <td className="px-4 py-3 font-mono">{acc.principal}</td>
                        <td className="px-4 py-3 font-mono">{acc.monthlyInstallment}</td>
                        <td className="px-4 py-3 font-mono font-bold">{acc.outstandingBalance}</td>
                        <td className="px-4 py-3">{acc.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ),
          },
        ]}
      />

      {disburseApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold">Disburse {disburseApp.applicationNumber}</h3>
              <button type="button" onClick={() => setDisburseApp(null)}>Close</button>
            </div>
            <input
              type="text"
              placeholder="Bank transfer / voucher reference"
              value={disburseRef}
              onChange={(e) => setDisburseRef(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            />
            <input
              type="date"
              value={firstDueDate}
              onChange={(e) => setFirstDueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            />
            <button
              type="button"
              disabled={!disburseRef.trim() || disburseMutation.isPending}
              onClick={() => disburseMutation.mutate()}
              className="w-full py-2 rounded-lg bg-emerald-600 text-white font-semibold disabled:opacity-50"
            >
              Confirm Disbursement & Create Schedule
            </button>
          </div>
        </div>
      )}
    </AppPageShell>
  );
};
