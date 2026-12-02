import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createPaymentBatch,
  exportPaymentBatchCsv,
  formatLkr,
  getDepartmentCostReport,
  getIntegrationSummary,
  getPayrollConfig,
  getPayrollSummaryReport,
  getStatutoryFilingReport,
  listEmployeeSalaries,
  listPaymentBatches,
  listPayrollAdjustments,
  listSalaryComponents,
  listTaxSlabSets,
  PayslipDto,
  publishRunPayslips,
  reconcilePaymentBatch,
  updatePayrollConfig,
} from '../../lib/payroll-api';
import { PayslipDocument } from './PayslipDocument';

export const EmployeesSalaryTab: React.FC = () => {
  const { data: structures = [], isLoading } = useQuery({
    queryKey: ['hr-employee-salaries'],
    queryFn: () => listEmployeeSalaries('ACTIVE'),
  });

  if (isLoading) return <div className="p-6 text-sm text-slate-500">Loading salary structures...</div>;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
      <table className="w-full text-sm text-left">
        <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500">
          <tr>
            <th className="px-4 py-3">Employee</th>
            <th className="px-4 py-3">Department / Designation</th>
            <th className="px-4 py-3">Grade / Band</th>
            <th className="px-4 py-3">Type</th>
            <th className="px-4 py-3">Basic Salary</th>
            <th className="px-4 py-3">Gross Salary</th>
            <th className="px-4 py-3">Effective From</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {structures.length === 0 ? (
            <tr>
              <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                No active salary structures configured yet.
              </td>
            </tr>
          ) : (
            structures.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3">
                  <div className="font-medium text-slate-900 dark:text-white">{s.user?.name}</div>
                  <div className="text-xs text-slate-500">{s.user?.profile?.employeeCode || s.user?.email}</div>
                </td>
                <td className="px-4 py-3">
                  <div>{s.user?.department?.name || '—'}</div>
                  <div className="text-xs text-slate-500">{s.user?.designation?.name || '—'}</div>
                </td>
                <td className="px-4 py-3">
                  {s.grade?.name || '—'} {s.band ? `(${s.band.name})` : ''}
                </td>
                <td className="px-4 py-3">{s.structureType}</td>
                <td className="px-4 py-3 font-mono">{formatLkr(s.basicSalary)}</td>
                <td className="px-4 py-3 font-mono font-semibold">{formatLkr(s.grossSalary)}</td>
                <td className="px-4 py-3">{s.effectiveFrom.slice(0, 10)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};

export const ComponentsCatalogTab: React.FC<{
  categoryFilter?: 'EARNING' | 'DEDUCTION';
}> = ({ categoryFilter }) => {
  const { data: components = [] } = useQuery({
    queryKey: ['payroll-components'],
    queryFn: () => listSalaryComponents(true),
  });
  const { data: adjustments = [] } = useQuery({
    queryKey: ['payroll-adjustments'],
    queryFn: listPayrollAdjustments,
    enabled: categoryFilter === 'DEDUCTION',
  });

  const filtered = categoryFilter
    ? components.filter((c: any) => c.category === categoryFilter)
    : components;

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Calc Type</th>
              <th className="px-4 py-3">Taxable</th>
              <th className="px-4 py-3">EPF/ETF Liable</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((c: any) => (
              <tr key={c.id}>
                <td className="px-4 py-3 font-mono font-medium">{c.code}</td>
                <td className="px-4 py-3">{c.name}</td>
                <td className="px-4 py-3">{c.category}</td>
                <td className="px-4 py-3">{c.calculationType}</td>
                <td className="px-4 py-3">{c.isTaxable ? 'Yes' : 'No'}</td>
                <td className="px-4 py-3">{c.isEpfEtfLiable ? 'Yes' : 'No'}</td>
                <td className="px-4 py-3">{c.isActive ? 'Active' : 'Inactive'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {categoryFilter === 'DEDUCTION' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="font-semibold text-slate-900 dark:text-white mb-3">
            Period Adjustments & Advance Recoveries
          </h3>
          {adjustments.length === 0 ? (
            <p className="text-sm text-slate-500">No pending or applied adjustments.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {adjustments.map((a: any) => (
                <div key={a.id} className="py-2.5 flex justify-between">
                  <div>
                    <span className="font-medium">{a.user?.name}</span> — {a.description} ({a.type})
                  </div>
                  <div className="font-mono">
                    {formatLkr(a.amount)} <span className="text-xs text-slate-500">({a.status})</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const IntegrationReviewTab: React.FC<{
  mode: 'leave' | 'attendance' | 'overtime';
}> = ({ mode }) => {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const [periodStart, setPeriodStart] = useState(`${y}-${m}-01`);
  const [periodEnd, setPeriodEnd] = useState(`${y}-${m}-28`);

  const { data } = useQuery({
    queryKey: ['hr-integration-summary', periodStart, periodEnd],
    queryFn: () => getIntegrationSummary({ periodStart, periodEnd }),
  });

  const employees = data?.employees ?? [];

  return (
    <div className="space-y-4">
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
              <th className="px-4 py-3">Department</th>
              {mode === 'leave' && (
                <>
                  <th className="px-4 py-3">Paid Leave Days</th>
                  <th className="px-4 py-3">Unpaid Leave Days</th>
                  <th className="px-4 py-3">Post-Cutoff Leaves</th>
                </>
              )}
              {mode === 'attendance' && (
                <>
                  <th className="px-4 py-3">Working Days</th>
                  <th className="px-4 py-3">Present Days</th>
                  <th className="px-4 py-3">Unexcused Absent Days</th>
                </>
              )}
              {mode === 'overtime' && (
                <>
                  <th className="px-4 py-3">Approved OT (hrs)</th>
                  <th className="px-4 py-3">Pending OT (hrs)</th>
                  <th className="px-4 py-3">Approved Timesheet (hrs)</th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {employees.map((emp: any) => (
              <tr key={emp.userId}>
                <td className="px-4 py-3 font-medium">{emp.name}</td>
                <td className="px-4 py-3">{emp.departmentName || '—'}</td>
                {mode === 'leave' && (
                  <>
                    <td className="px-4 py-3">{emp.paidLeaveDays}</td>
                    <td className="px-4 py-3 text-rose-600 font-semibold">{emp.unpaidLeaveDays}</td>
                    <td className="px-4 py-3">{emp.postCutoffLeaveCount}</td>
                  </>
                )}
                {mode === 'attendance' && (
                  <>
                    <td className="px-4 py-3">{emp.workingDaysInPeriod}</td>
                    <td className="px-4 py-3">{emp.presentDays}</td>
                    <td className="px-4 py-3 text-rose-600 font-semibold">{emp.unexcusedAbsentDays}</td>
                  </>
                )}
                {mode === 'overtime' && (
                  <>
                    <td className="px-4 py-3 font-mono font-semibold text-emerald-600">
                      {(emp.approvedOvertimeMinutes / 60).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 font-mono text-amber-600">
                      {(emp.pendingOvertimeMinutes / 60).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 font-mono">
                      {(emp.approvedTimesheetMinutes / 60).toFixed(2)}
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const HrPayslipsTab: React.FC<{ runs: any[] }> = ({ runs }) => {
  const qc = useQueryClient();
  const [selectedRunId, setSelectedRunId] = useState<string>(runs[0]?.id ?? '');
  const [previewPayslip, setPreviewPayslip] = useState<PayslipDto | null>(null);

  const runPayslips = runs.find((r) => r.id === selectedRunId)?.payslips ?? [];

  const publishMut = useMutation({
    mutationFn: (runId: string) => publishRunPayslips(runId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hr-payroll-runs'] }),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <select
          value={selectedRunId}
          onChange={(e) => setSelectedRunId(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
        >
          <option value="">Select a Payroll Run...</option>
          {runs.map((r) => (
            <option key={r.id} value={r.id}>
              {r.runCode} ({r.status})
            </option>
          ))}
        </select>
        {selectedRunId && (
          <button
            onClick={() => publishMut.mutate(selectedRunId)}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
          >
            Publish Payslips to Employees
          </button>
        )}
      </div>

      {previewPayslip && (
        <PayslipDocument payslip={previewPayslip} onClose={() => setPreviewPayslip(null)} />
      )}

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Payslip No</th>
              <th className="px-4 py-3">Employee</th>
              <th className="px-4 py-3">Gross</th>
              <th className="px-4 py-3">Deductions</th>
              <th className="px-4 py-3">Net Salary</th>
              <th className="px-4 py-3">Published</th>
              <th className="px-4 py-3 text-right">Preview</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {runPayslips.map((p: PayslipDto) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-mono">{p.payslipNumber}</td>
                <td className="px-4 py-3">{p.employeeName}</td>
                <td className="px-4 py-3 font-mono">{formatLkr(p.grossEarnings)}</td>
                <td className="px-4 py-3 font-mono text-rose-600">{formatLkr(p.totalDeductions)}</td>
                <td className="px-4 py-3 font-mono font-semibold">{formatLkr(p.netSalary)}</td>
                <td className="px-4 py-3">{p.isPublished ? 'Yes' : 'No'}</td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => setPreviewPayslip(p)}
                    className="px-3 py-1 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
                  >
                    View
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const PaymentsTab: React.FC<{ runs: any[] }> = ({ runs }) => {
  const qc = useQueryClient();
  const [selectedRunId, setSelectedRunId] = useState('');
  const [method, setMethod] = useState<'BANK_TRANSFER' | 'CASH' | 'MANUAL_CHEQUE'>('BANK_TRANSFER');

  const { data: batches = [] } = useQuery({
    queryKey: ['payroll-payment-batches'],
    queryFn: () => listPaymentBatches(),
  });

  const createBatchMut = useMutation({
    mutationFn: () => createPaymentBatch(selectedRunId, method),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payroll-payment-batches'] });
      qc.invalidateQueries({ queryKey: ['hr-payroll-runs'] });
    },
  });

  const reconcileMut = useMutation({
    mutationFn: (batchId: string) => reconcilePaymentBatch(batchId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payroll-payment-batches'] });
      qc.invalidateQueries({ queryKey: ['hr-payroll-runs'] });
    },
  });

  const handleExportCsv = async (batchId: string) => {
    const { filename, csv } = await exportPaymentBatchCsv(batchId);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    qc.invalidateQueries({ queryKey: ['payroll-payment-batches'] });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <select
          value={selectedRunId}
          onChange={(e) => setSelectedRunId(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
        >
          <option value="">Select Approved Run...</option>
          {runs
            .filter((r) => r.status === 'APPROVED' || r.status === 'PAYMENT_PROCESSING')
            .map((r) => (
              <option key={r.id} value={r.id}>
                {r.runCode} ({formatLkr(r.totalNet)})
              </option>
            ))}
        </select>
        <select
          value={method}
          onChange={(e) => setMethod(e.target.value as any)}
          className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
        >
          <option value="BANK_TRANSFER">Bank Transfer</option>
          <option value="CASH">Cash</option>
          <option value="MANUAL_CHEQUE">Manual Cheque</option>
        </select>
        <button
          disabled={!selectedRunId || createBatchMut.isPending}
          onClick={() => createBatchMut.mutate()}
          className="px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 text-white disabled:opacity-50"
        >
          Create Payment Batch
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Batch Code</th>
              <th className="px-4 py-3">Run</th>
              <th className="px-4 py-3">Method</th>
              <th className="px-4 py-3">Items</th>
              <th className="px-4 py-3">Total Amount</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {batches.map((b: any) => (
              <tr key={b.id}>
                <td className="px-4 py-3 font-mono font-medium">{b.batchCode}</td>
                <td className="px-4 py-3">{b.payrollRun?.runCode}</td>
                <td className="px-4 py-3">{b.paymentMethod}</td>
                <td className="px-4 py-3">{b.itemCount}</td>
                <td className="px-4 py-3 font-mono">{formatLkr(b.totalAmount)}</td>
                <td className="px-4 py-3">{b.status}</td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button
                    onClick={() => handleExportCsv(b.id)}
                    className="px-3 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
                  >
                    Export CSV
                  </button>
                  {b.status !== 'COMPLETED' && (
                    <button
                      onClick={() => reconcileMut.mutate(b.id)}
                      className="px-3 py-1 text-xs rounded-lg bg-emerald-600 text-white"
                    >
                      Reconcile & Mark Paid
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const TaxAndStatutoryTab: React.FC<{ runs: any[] }> = ({ runs }) => {
  const { data: slabSets = [] } = useQuery({
    queryKey: ['payroll-tax-slabs'],
    queryFn: listTaxSlabSets,
  });
  const latestRunId = runs[0]?.id;
  const { data: statutoryReport } = useQuery({
    queryKey: ['payroll-statutory-report', latestRunId],
    queryFn: () => getStatutoryFilingReport(latestRunId),
    enabled: Boolean(latestRunId),
  });

  return (
    <div className="space-y-6">
      {slabSets.map((set: any) => (
        <div
          key={set.id}
          className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-3"
        >
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-slate-900 dark:text-white">{set.name}</h3>
            <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              {set.isActive ? 'Active' : 'Inactive'}
            </span>
          </div>
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2">Min (LKR)</th>
                <th className="py-2">Max (LKR)</th>
                <th className="py-2">Rate %</th>
                <th className="py-2">Constant Deduction (LKR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
              {set.slabs.map((s: any) => (
                <tr key={s.id}>
                  <td className="py-2">{formatLkr(s.minAmount)}</td>
                  <td className="py-2">{s.maxAmount ? formatLkr(s.maxAmount) : 'Above'}</td>
                  <td className="py-2">{s.ratePercent}%</td>
                  <td className="py-2">{formatLkr(s.constantDeduction)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}

      {statutoryReport && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="font-bold text-slate-900 dark:text-white mb-3">
            EPF / ETF / APIT Filing Schedule ({statutoryReport.run?.runCode})
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2">Employee</th>
                  <th className="py-2">EPF 8%</th>
                  <th className="py-2">EPF 12%</th>
                  <th className="py-2">Total EPF 20%</th>
                  <th className="py-2">ETF 3%</th>
                  <th className="py-2">APIT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                {statutoryReport.rows.map((r: any) => (
                  <tr key={r.payslipNumber}>
                    <td className="py-2 font-sans">{r.employeeName}</td>
                    <td className="py-2">{formatLkr(r.employeeEpf)}</td>
                    <td className="py-2">{formatLkr(r.employerEpf)}</td>
                    <td className="py-2 font-semibold">{formatLkr(r.totalEpf)}</td>
                    <td className="py-2">{formatLkr(r.employerEtf)}</td>
                    <td className="py-2">{formatLkr(r.apitTax)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export const ReportsTab: React.FC = () => {
  const { data: summary } = useQuery({
    queryKey: ['payroll-summary-report'],
    queryFn: () => getPayrollSummaryReport(),
  });
  const { data: deptReport } = useQuery({
    queryKey: ['payroll-dept-report'],
    queryFn: () => getDepartmentCostReport(),
  });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500">YTD Gross</div>
          <div className="text-lg font-bold font-mono mt-1">{formatLkr(summary?.totals?.totalGross)}</div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500">YTD Deductions</div>
          <div className="text-lg font-bold font-mono text-rose-600 mt-1">
            {formatLkr(summary?.totals?.totalDeductions)}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500">YTD Net Paid</div>
          <div className="text-lg font-bold font-mono text-emerald-600 mt-1">
            {formatLkr(summary?.totals?.totalNet)}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500">YTD Employer EPF+ETF</div>
          <div className="text-lg font-bold font-mono mt-1">
            {formatLkr(summary?.totals?.totalEmployerContributions)}
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
        <h3 className="font-bold text-slate-900 dark:text-white mb-3">
          Department Cost Breakdown {deptReport?.run ? `(${deptReport.run.runCode})` : ''}
        </h3>
        <table className="w-full text-sm text-left">
          <thead className="text-xs uppercase text-slate-500">
            <tr>
              <th className="py-2">Department</th>
              <th className="py-2">Employees</th>
              <th className="py-2">Gross</th>
              <th className="py-2">Deductions</th>
              <th className="py-2">Net</th>
              <th className="py-2">Employer EPF/ETF</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
            {(deptReport?.departments ?? []).map((d: any) => (
              <tr key={d.department}>
                <td className="py-2 font-sans font-medium">{d.department}</td>
                <td className="py-2">{d.employees}</td>
                <td className="py-2">{formatLkr(d.gross)}</td>
                <td className="py-2 text-rose-600">{formatLkr(d.deductions)}</td>
                <td className="py-2 font-semibold">{formatLkr(d.net)}</td>
                <td className="py-2">{formatLkr(d.employerContributions)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const PayrollSettingsTab: React.FC = () => {
  const qc = useQueryClient();
  const { data: config } = useQuery({
    queryKey: ['payroll-config'],
    queryFn: getPayrollConfig,
  });

  const updateMut = useMutation({
    mutationFn: (payload: Record<string, unknown>) => updatePayrollConfig(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payroll-config'] }),
  });

  if (!config) return null;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 max-w-3xl">
      <h3 className="text-lg font-bold text-slate-900 dark:text-white">
        Payroll Rules & Sri Lanka Statutory Configuration
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        <div>
          <span className="text-xs text-slate-500 block">Default Currency</span>
          <span className="font-mono font-semibold">{config.defaultCurrency}</span>
        </div>
        <div>
          <span className="text-xs text-slate-500 block">Default Frequency</span>
          <span className="font-semibold">{config.defaultFrequency}</span>
        </div>
        <div>
          <span className="text-xs text-slate-500 block">Leave Cutoff Day / Pay Day</span>
          <span className="font-semibold">
            Day {config.cutoffDayOfMonth} / Day {config.payDayOfMonth}
          </span>
        </div>
        <div>
          <span className="text-xs text-slate-500 block">Unpaid Leave Calculation Basis</span>
          <select
            value={config.unpaidLeaveBasis}
            onChange={(e) => updateMut.mutate({ unpaidLeaveBasis: e.target.value })}
            className="mt-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
          >
            <option value="WORKING_DAYS">Working Days</option>
            <option value="CALENDAR_DAYS">Calendar Days</option>
            <option value="FIXED_30_DAYS">Fixed 30 Days</option>
          </select>
        </div>
        <div>
          <span className="text-xs text-slate-500 block">EPF / ETF Rates</span>
          <span className="font-mono">
            Employee EPF {config.employeeEpfRate}% | Employer EPF {config.employerEpfRate}% | ETF{' '}
            {config.employerEtfRate}%
          </span>
        </div>
        <div>
          <span className="text-xs text-slate-500 block">Segregation of Duties (SoD)</span>
          <label className="inline-flex items-center gap-2 mt-1">
            <input
              type="checkbox"
              checked={config.enforceSegregationOfDuties}
              onChange={(e) => updateMut.mutate({ enforceSegregationOfDuties: e.target.checked })}
            />
            Enforce Creator ≠ Approver ≠ Payer
          </label>
        </div>
      </div>
    </div>
  );
};
