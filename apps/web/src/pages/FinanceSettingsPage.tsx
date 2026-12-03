import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Lock, RotateCcw, Settings2 } from 'lucide-react';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { ErrorBanner } from '../components/common/ErrorBanner';
import {
  getStatutoryFinanceConfig,
  resetStatutoryRule,
  StatutoryRuleItem,
  updateStatutoryRule,
} from '../lib/finance-settings-api';

export const FinanceSettingsPage: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<StatutoryRuleItem | null>(null);
  const [rateInput, setRateInput] = useState<string>('');
  const [reasonInput, setReasonInput] = useState<string>('');
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ['finance-statutory-settings'],
    queryFn: getStatutoryFinanceConfig,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ratePercent, reason }: { id: string; ratePercent: number | null; reason: string }) =>
      updateStatutoryRule(id, { ratePercent, reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finance-statutory-settings'] });
      setEditingRule(null);
    },
  });

  const resetMutation = useMutation({
    mutationFn: (id: string) => resetStatutoryRule(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finance-statutory-settings'] });
    },
  });

  const payrollRules = data?.rules.filter((r) => r.isPayrollMapped) ?? [];
  const taxRules = data?.rules.filter((r) => !r.isPayrollMapped) ?? [];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <DashboardNavbar onToggleSidebar={() => setIsSidebarOpen((p) => !p)} />

      <div className="flex flex-1">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Settings2 className="w-6 h-6 text-indigo-500" />
                Finance Settings &amp; Statutory Country Pack
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Configurable statutory rates, effective-dated slab tables, rounding rules, and GL account mappings.
              </p>
            </div>

            {data?.setting && (
              <div className="flex items-center gap-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Pack: {data.setting.countryCode}
                </span>
                <span className="text-slate-400">•</span>
                <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                  Base Currency: {data.setting.baseCurrency}
                </span>
                <span className="text-slate-400">•</span>
                <span className="text-slate-500 dark:text-slate-400">
                  Rounding: {data.setting.statutoryRounding}
                </span>
              </div>
            )}
          </div>

          <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-xl p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
              <strong>Compliance Notice:</strong> Seeded Sri Lanka (LK) statutory rates (EPF 8%/12%, ETF 3%, APIT slabs, VAT 18%, SSCL 2.5%) are starting values only. Verify all rates, thresholds, and effective dates with the Inland Revenue Department (IRD), the Labour Department, or a Sri Lankan Chartered Accountant before production payroll or tax filing. Rules lock automatically once payroll journals are posted.
            </p>
          </div>

          {error && <ErrorBanner message="Unable to load Finance Settings." />}

          {isLoading || !data ? (
            <div className="py-16 flex justify-center">
              <LoadingSpinner size="lg" />
            </div>
          ) : (
            <>
              <RuleSection
                title="Payroll Statutory Mapping (EPF, ETF & APIT)"
                subtitle="Mapped to payroll liability and employer expense GL accounts. VAT & SSCL are excluded."
                rules={payrollRules}
                onEdit={(rule) => {
                  setEditingRule(rule);
                  setRateInput(rule.ratePercent !== null ? String(rule.ratePercent) : '');
                  setReasonInput('');
                }}
                onReset={(id) => resetMutation.mutate(id)}
              />

              <RuleSection
                title="General Indirect Tax Accounts & Rules (Separate from Payroll)"
                subtitle="Used for customer invoicing, AP, and turnover tax — never posted in payroll runs."
                rules={taxRules}
                onEdit={(rule) => {
                  setEditingRule(rule);
                  setRateInput(rule.ratePercent !== null ? String(rule.ratePercent) : '');
                  setReasonInput('');
                }}
                onReset={(id) => resetMutation.mutate(id)}
              />

              {/* Seeded GL Accounts */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
                  Seeded Sri Lanka (LK) Statutory Chart of Accounts
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <th className="py-2 pr-4">Code</th>
                        <th className="py-2 pr-4">Account Name</th>
                        <th className="py-2 pr-4">Type</th>
                        <th className="py-2 pr-4">Category</th>
                        <th className="py-2">Description</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {data.accounts.map((acc) => (
                        <tr key={acc.id}>
                          <td className="py-2.5 pr-4 font-mono font-semibold text-slate-900 dark:text-white">
                            {acc.code}
                          </td>
                          <td className="py-2.5 pr-4 font-medium text-slate-800 dark:text-slate-200">
                            {acc.name}
                          </td>
                          <td className="py-2.5 pr-4">{acc.accountType}</td>
                          <td className="py-2.5 pr-4 text-slate-500">{acc.subType}</td>
                          <td className="py-2.5 text-slate-500 dark:text-slate-400">
                            {acc.description}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* Edit Modal */}
          {editingRule && (
            <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-5 space-y-4">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Customize {editingRule.name}
                </h3>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Rate (%)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={rateInput}
                    onChange={(e) => setRateInput(e.target.value)}
                    disabled={editingRule.ruleType === 'APIT'}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Audit Reason
                  </label>
                  <input
                    type="text"
                    value={reasonInput}
                    onChange={(e) => setReasonInput(e.target.value)}
                    placeholder="e.g., Updated per IRD circular"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingRule(null)}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={updateMutation.isPending}
                    onClick={() =>
                      updateMutation.mutate({
                        id: editingRule.id,
                        ratePercent: rateInput === '' ? null : Number(rateInput),
                        reason: reasonInput || 'Customized in Finance Settings',
                      })
                    }
                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    Save Override
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

const RuleSection: React.FC<{
  title: string;
  subtitle: string;
  rules: StatutoryRuleItem[];
  onEdit: (rule: StatutoryRuleItem) => void;
  onReset: (id: string) => void;
}> = ({ title, subtitle, rules, onEdit, onReset }) => (
  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
    <div>
      <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h2>
      <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
    </div>

    <div className="divide-y divide-slate-100 dark:divide-slate-800">
      {rules.map((rule) => (
        <div key={rule.id} className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                {rule.name}
              </span>
              {rule.isCustomized ? (
                <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                  Customized
                </span>
              ) : (
                <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> LK Default
                </span>
              )}
              {rule.isLocked && (
                <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Locked
                </span>
              )}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-4 gap-y-1">
              <span>
                Rate:{' '}
                <strong className="text-slate-700 dark:text-slate-200">
                  {rule.ratePercent !== null
                    ? `${rule.ratePercent}%`
                    : rule.taxSlabSet
                      ? rule.taxSlabSet.name
                      : 'Slab Table'}
                </strong>
              </span>
              <span>Base: {rule.calculationBase}</span>
              <span>Effective: {rule.effectiveFrom.slice(0, 10)}</span>
              {rule.debitAccount && (
                <span>
                  Debit: {rule.debitAccount.code} {rule.debitAccount.name}
                </span>
              )}
              {rule.creditAccount && (
                <span>
                  Credit: {rule.creditAccount.code} {rule.creditAccount.name}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!rule.isLocked && (
              <>
                <button
                  type="button"
                  onClick={() => onEdit(rule)}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Customize
                </button>
                {rule.isCustomized && (
                  <button
                    type="button"
                    onClick={() => onReset(rule.id)}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  </div>
);
