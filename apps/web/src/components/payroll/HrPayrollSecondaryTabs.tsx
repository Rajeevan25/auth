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
  SalaryComponentCategory,
  updatePayrollConfig,
  upsertSalaryComponent,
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

type ComponentFormState = {
  id?: string;
  code: string;
  name: string;
  category: SalaryComponentCategory;
  calculationType: 'FIXED' | 'PERCENTAGE_OF_BASIC' | 'PERCENTAGE_OF_GROSS' | 'VARIABLE_INPUT';
  defaultValue: number;
  isTaxable: boolean;
  isEpfEtfLiable: boolean;
  isStatutory: boolean;
  isProratedOnLeave: boolean;
  displayOrder: number;
  isActive: boolean;
  description: string;
};

const createEmptyComponentForm = (
  category: SalaryComponentCategory = 'EARNING',
): ComponentFormState => ({
  code: '',
  name: '',
  category,
  calculationType: 'FIXED',
  defaultValue: 0,
  isTaxable: true,
  isEpfEtfLiable: false,
  isStatutory: false,
  isProratedOnLeave: true,
  displayOrder: 100,
  isActive: true,
  description: '',
});

export const ComponentsCatalogTab: React.FC<{
  categoryFilter?: 'EARNING' | 'DEDUCTION';
}> = ({ categoryFilter }) => {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState<ComponentFormState>(() =>
    createEmptyComponentForm(categoryFilter ?? 'EARNING'),
  );

  const { data: components = [] } = useQuery({
    queryKey: ['payroll-components'],
    queryFn: () => listSalaryComponents(true),
  });
  const { data: adjustments = [] } = useQuery({
    queryKey: ['payroll-adjustments'],
    queryFn: listPayrollAdjustments,
    enabled: categoryFilter === 'DEDUCTION',
  });

  const saveMut = useMutation({
    mutationFn: (payload: ComponentFormState) =>
      upsertSalaryComponent({
        ...(payload.id ? { id: payload.id } : {}),
        code: payload.code.trim().toUpperCase(),
        name: payload.name.trim(),
        category: payload.category,
        calculationType: payload.calculationType,
        defaultValue: Number(payload.defaultValue) || 0,
        isTaxable: payload.isTaxable,
        isEpfEtfLiable: payload.isEpfEtfLiable,
        isStatutory: payload.isStatutory,
        isProratedOnLeave: payload.isProratedOnLeave,
        displayOrder: Number(payload.displayOrder) || 100,
        isActive: payload.isActive,
        description: payload.description.trim() || null,
      }),
    onSuccess: () => {
      setFormError(null);
      setShowForm(false);
      setForm(createEmptyComponentForm(categoryFilter ?? 'EARNING'));
      qc.invalidateQueries({ queryKey: ['payroll-components'] });
    },
    onError: (err: any) => {
      setFormError(err?.response?.data?.message || 'Failed to save salary component');
    },
  });

  const openCreate = () => {
    setFormError(null);
    setForm(createEmptyComponentForm(categoryFilter ?? 'EARNING'));
    setShowForm(true);
  };

  const openEdit = (c: any) => {
    setFormError(null);
    setForm({
      id: c.id,
      code: c.code ?? '',
      name: c.name ?? '',
      category: c.category ?? (categoryFilter ?? 'EARNING'),
      calculationType: c.calculationType ?? 'FIXED',
      defaultValue: Number(c.defaultValue ?? 0),
      isTaxable: Boolean(c.isTaxable),
      isEpfEtfLiable: Boolean(c.isEpfEtfLiable),
      isStatutory: Boolean(c.isStatutory),
      isProratedOnLeave: Boolean(c.isProratedOnLeave),
      displayOrder: Number(c.displayOrder ?? 100),
      isActive: Boolean(c.isActive),
      description: c.description ?? '',
    });
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (form.code.trim().length < 2 || form.name.trim().length < 2) {
      setFormError('Code and Name must each be at least 2 characters.');
      return;
    }
    saveMut.mutate(form);
  };

  const filtered = categoryFilter
    ? components.filter((c: any) => c.category === categoryFilter)
    : components;

  const tabTitle =
    categoryFilter === 'EARNING'
      ? 'Allowances & Benefits'
      : categoryFilter === 'DEDUCTION'
        ? 'Deductions'
        : 'Salary Components';

  const addButtonLabel =
    categoryFilter === 'EARNING'
      ? '+ Add Allowance'
      : categoryFilter === 'DEDUCTION'
        ? '+ Add Deduction'
        : '+ Add Component';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-900 dark:text-white">{tabTitle}</h3>
          <p className="text-xs text-slate-500">
            Configure reusable earnings, allowances, and deductions for employee salary structures.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="px-4 py-2 text-xs font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
        >
          {addButtonLabel}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-sm text-slate-900 dark:text-white">
              {form.id ? `Edit Component (${form.code})` : addButtonLabel.replace('+ ', 'New ')}
            </h4>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            >
              Cancel
            </button>
          </div>

          {formError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
            <div>
              <label className="text-xs text-slate-500 block">Code *</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={30}
                placeholder="e.g. TRANSPORT"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                className="mt-1 w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent font-mono uppercase"
              />
            </div>
            <div>
              <label className="text-xs text-slate-500 block">Name *</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                placeholder="e.g. Transport Allowance"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1 w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
              />
            </div>
            <div>
              <label className="text-xs text-slate-500 block">Category</label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as SalaryComponentCategory })
                }
                disabled={Boolean(categoryFilter)}
                className="mt-1 w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent disabled:opacity-60"
              >
                <option value="EARNING">EARNING (Allowance / Benefit)</option>
                <option value="DEDUCTION">DEDUCTION</option>
                <option value="EMPLOYER_CONTRIBUTION">EMPLOYER_CONTRIBUTION</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-500 block">Calculation Type</label>
              <select
                value={form.calculationType}
                onChange={(e) =>
                  setForm({
                    ...form,
                    calculationType: e.target.value as ComponentFormState['calculationType'],
                  })
                }
                className="mt-1 w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
              >
                <option value="FIXED">Fixed Amount</option>
                <option value="PERCENTAGE_OF_BASIC">% of Basic</option>
                <option value="PERCENTAGE_OF_GROSS">% of Gross</option>
                <option value="VARIABLE_INPUT">Variable Input</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-500 block">Default Value</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.defaultValue}
                onChange={(e) => setForm({ ...form, defaultValue: Number(e.target.value) })}
                className="mt-1 w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent font-mono"
              />
            </div>
            <div>
              <label className="text-xs text-slate-500 block">Display Order</label>
              <input
                type="number"
                min={1}
                max={999}
                value={form.displayOrder}
                onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })}
                className="mt-1 w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs text-slate-500 block">Description</label>
              <input
                type="text"
                maxLength={300}
                placeholder="Optional notes"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="mt-1 w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-xs pt-1">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.isTaxable}
                onChange={(e) => setForm({ ...form, isTaxable: e.target.checked })}
              />
              Taxable
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.isEpfEtfLiable}
                onChange={(e) => setForm({ ...form, isEpfEtfLiable: e.target.checked })}
              />
              EPF/ETF Liable
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.isStatutory}
                onChange={(e) => setForm({ ...form, isStatutory: e.target.checked })}
              />
              Statutory
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.isProratedOnLeave}
                onChange={(e) => setForm({ ...form, isProratedOnLeave: e.target.checked })}
              />
              Prorated on Leave
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              />
              Active
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saveMut.isPending}
              className="px-4 py-1.5 text-xs font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saveMut.isPending ? 'Saving...' : form.id ? 'Update Component' : 'Save Component'}
            </button>
          </div>
        </form>
      )}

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
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                  No components found. Click &ldquo;{addButtonLabel}&rdquo; to create one.
                </td>
              </tr>
            ) : (
              filtered.map((c: any) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-mono font-medium">{c.code}</td>
                  <td className="px-4 py-3">{c.name}</td>
                  <td className="px-4 py-3">{c.category}</td>
                  <td className="px-4 py-3">{c.calculationType}</td>
                  <td className="px-4 py-3">{c.isTaxable ? 'Yes' : 'No'}</td>
                  <td className="px-4 py-3">{c.isEpfEtfLiable ? 'Yes' : 'No'}</td>
                  <td className="px-4 py-3">{c.isActive ? 'Active' : 'Inactive'}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openEdit(c)}
                      className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))
            )}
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
