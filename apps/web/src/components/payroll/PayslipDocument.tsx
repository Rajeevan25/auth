import React from 'react';
import { Printer, X, FileCheck2 } from 'lucide-react';
import { formatLkr, PayslipDto } from '../../lib/payroll-api';

interface PayslipDocumentProps {
  payslip: PayslipDto;
  onClose?: () => void;
}

const fmtDate = (iso?: string | null) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const PayslipDocument: React.FC<PayslipDocumentProps> = ({ payslip, onClose }) => {
  const earnings = payslip.lineItems.filter((i) => i.category === 'EARNING');
  const deductions = payslip.lineItems.filter((i) => i.category === 'DEDUCTION');
  const employerItems = payslip.lineItems.filter((i) => i.category === 'EMPLOYER_CONTRIBUTION');

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden print:shadow-none print:border-0">
      {/* Action Bar (Hidden in Print) */}
      <div className="flex items-center justify-between px-6 py-4 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 print:hidden">
        <div className="flex items-center gap-2">
          <FileCheck2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          <span className="font-semibold text-slate-900 dark:text-white">
            Payslip {payslip.payslipNumber}
          </span>
          {payslip.version > 1 && (
            <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
              v{payslip.version} Reissued
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
          >
            <Printer className="w-4 h-4" />
            Download / Print PDF
          </button>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
              aria-label="Close payslip"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Printable Document Body */}
      <div className="p-6 sm:p-8 space-y-6 text-sm text-slate-800 dark:text-slate-200">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-700 pb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              SALARY PAYSLIP
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Payslip No: <span className="font-mono font-medium">{payslip.payslipNumber}</span> •
              Version {payslip.version}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <div className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Payroll Period
            </div>
            <div className="font-semibold text-slate-900 dark:text-white">
              {payslip.payrollRun
                ? `${fmtDate(payslip.payrollRun.periodStart)} – ${fmtDate(payslip.payrollRun.periodEnd)}`
                : '—'}
            </div>
          </div>
        </div>

        {payslip.reissueReason && (
          <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
            <strong>Reissue Note (v{payslip.version}):</strong> {payslip.reissueReason}
          </div>
        )}

        {/* A. Employee Information */}
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
            A. Employee Information
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
            <div>
              <span className="text-xs text-slate-500 block">Employee ID</span>
              <span className="font-medium">{payslip.employeeCode || '—'}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Full Name</span>
              <span className="font-medium">{payslip.employeeName}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Designation</span>
              <span className="font-medium">{payslip.designationName || '—'}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Department</span>
              <span className="font-medium">{payslip.departmentName || '—'}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Branch / Location</span>
              <span className="font-medium">{payslip.branchName || 'Head Office'}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Employment Type</span>
              <span className="font-medium">{payslip.employmentType || 'FULL_TIME'}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Joining Date</span>
              <span className="font-medium">{fmtDate(payslip.joiningDate)}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Payment Date</span>
              <span className="font-medium">{fmtDate(payslip.payrollRun?.paymentDate)}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Bank Account Ref</span>
              <span className="font-mono font-medium">{payslip.maskedBankAccount || '—'}</span>
            </div>
          </div>
        </div>

        {/* B. Earnings & C. Deductions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* B. Earnings */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-emerald-50 dark:bg-emerald-900/20 border-b border-slate-200 dark:border-slate-800 font-semibold text-emerald-800 dark:text-emerald-300">
              B. Earnings
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {earnings.map((item) => (
                <div key={item.id} className="flex items-center justify-between px-4 py-2.5">
                  <div>
                    <div className="font-medium">{item.name}</div>
                    {item.notes && <div className="text-xs text-slate-500">{item.notes}</div>}
                  </div>
                  <div className="font-mono">{formatLkr(item.amount)}</div>
                </div>
              ))}
              <div className="flex items-center justify-between px-4 py-3 bg-slate-50 dark:bg-slate-800/60 font-bold text-slate-900 dark:text-white">
                <span>Gross Earnings</span>
                <span className="font-mono">{formatLkr(payslip.grossEarnings)}</span>
              </div>
            </div>
          </div>

          {/* C. Deductions */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-rose-50 dark:bg-rose-900/20 border-b border-slate-200 dark:border-slate-800 font-semibold text-rose-800 dark:text-rose-300">
              C. Deductions
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {deductions.length === 0 ? (
                <div className="px-4 py-4 text-xs text-slate-500">No deductions for this period</div>
              ) : (
                deductions.map((item) => (
                  <div key={item.id} className="flex items-center justify-between px-4 py-2.5">
                    <div>
                      <div className="font-medium">{item.name}</div>
                      {item.notes && <div className="text-xs text-slate-500">{item.notes}</div>}
                    </div>
                    <div className="font-mono text-rose-600 dark:text-rose-400">
                      {formatLkr(item.amount)}
                    </div>
                  </div>
                ))
              )}
              <div className="flex items-center justify-between px-4 py-3 bg-slate-50 dark:bg-slate-800/60 font-bold text-slate-900 dark:text-white">
                <span>Total Deductions</span>
                <span className="font-mono text-rose-600 dark:text-rose-400">
                  {formatLkr(payslip.totalDeductions)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* D. Net Salary */}
        <div className="p-5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
              D. Net Salary Payable
            </div>
            <div className="text-xs text-indigo-600/80 dark:text-indigo-400 mt-0.5">
              Working Days: {Number(payslip.workingDays)} • Paid Leave: {Number(payslip.paidLeaveDays)} •
              Unpaid Leave: {Number(payslip.unpaidLeaveDays)} • OT:{' '}
              {(payslip.approvedOvertimeMinutes / 60).toFixed(1)}h
            </div>
          </div>
          <div className="text-2xl font-bold font-mono text-indigo-700 dark:text-indigo-300">
            {formatLkr(payslip.netSalary)}
          </div>
        </div>

        {/* Employer Contributions Footnote */}
        {employerItems.length > 0 && (
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Employer Statutory Contributions (not deducted from Net Pay):{' '}
              {employerItems.map((e) => `${e.name}: ${formatLkr(e.amount)}`).join(' | ')}
            </span>
            <span className="font-medium">
              Status: {payslip.paymentStatus}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
