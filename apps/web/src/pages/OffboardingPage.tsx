import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, CheckCircle2, DollarSign, ShieldAlert, X } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { TabbedPage } from '../components/common/TabbedPage';
import { ApprovalPanel } from '../components/common/ApprovalPanel';
import { SecureFileLink } from '../components/common/SecureFileLink';
import {
  addSettlementComponent,
  closeExitCase,
  createExitCase,
  createOrGetSettlement,
  ExitCaseItem,
  finalizeSettlement,
  getExitCaseById,
  getOffboardingOverview,
  listAllResignations,
  listExitCases,
  recordSettlementPayment,
  ResignationItem,
  setRehireEligibility,
  submitSettlementHrReview,
  updateClearanceItem,
  verifySettlementFinance,
  waiveClearanceItem,
} from '../lib/offboarding-api';
import { listGeneratedLetters } from '../lib/lifecycle-api';
import { apiClient as api } from '../lib/api';

const SETTLEMENT_EARNING_TYPES = [
  'FINAL_SALARY',
  'OVERTIME',
  'ALLOWANCE',
  'LEAVE_ENCASHMENT',
  'GRATUITY',
  'REIMBURSEMENT',
  'BONUS',
  'OTHER_EARNING',
];

const SETTLEMENT_DEDUCTION_TYPES = [
  'LOAN_RECOVERY',
  'ADVANCE_RECOVERY',
  'NOTICE_RECOVERY',
  'EXPENSE_RECOVERY',
  'OTHER_DEDUCTION',
];

export const OffboardingPage: React.FC = () => {
  const qc = useQueryClient();
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [showCreateCase, setShowCreateCase] = useState(false);

  // Create exit case state
  const [newEmpId, setNewEmpId] = useState('');
  const [newExitType, setNewExitType] = useState('TERMINATION');
  const [newLwd, setNewLwd] = useState(new Date().toISOString().slice(0, 10));

  // Manual F&F component state
  const [compDirection, setCompDirection] = useState<'EARNING' | 'DEDUCTION'>('EARNING');
  const [compType, setCompType] = useState('FINAL_SALARY');
  const [compDesc, setCompDesc] = useState('');
  const [compAmount, setCompAmount] = useState('');
  const [compJust, setCompJust] = useState('');

  // Payment state
  const [payRef, setPayRef] = useState('');

  const { data: overview } = useQuery<Record<string, number>>({
    queryKey: ['offboarding-overview'],
    queryFn: () => getOffboardingOverview().then((r) => r.data.data),
  });

  const { data: resignations = [] } = useQuery<ResignationItem[]>({
    queryKey: ['offboarding-resignations'],
    queryFn: () => listAllResignations().then((r) => r.data.data),
  });

  const { data: exitCases = [] } = useQuery<ExitCaseItem[]>({
    queryKey: ['offboarding-exit-cases'],
    queryFn: () => listExitCases().then((r) => r.data.data),
  });

  const { data: caseDetail } = useQuery<ExitCaseItem>({
    queryKey: ['offboarding-exit-case', selectedCaseId],
    queryFn: () => getExitCaseById(selectedCaseId!).then((r) => r.data.data),
    enabled: Boolean(selectedCaseId),
  });

  const { data: exitLetters = [] } = useQuery({
    queryKey: ['offboarding-letters'],
    queryFn: () => listGeneratedLetters('ExitCase').then((r) => r.data.data),
  });

  const { data: usersList = [] } = useQuery<Array<{ id: string; name: string; email: string }>>({
    queryKey: ['users-lookup'],
    queryFn: () =>
      api.get('/users?limit=100').then((r) => {
        const list = r.data?.users ?? r.data?.data?.users ?? r.data?.data;
        return Array.isArray(list) ? list : [];
      }),
  });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['offboarding-overview'] });
    qc.invalidateQueries({ queryKey: ['offboarding-exit-cases'] });
    qc.invalidateQueries({ queryKey: ['offboarding-resignations'] });
    if (selectedCaseId) {
      qc.invalidateQueries({ queryKey: ['offboarding-exit-case', selectedCaseId] });
    }
  };

  const createCaseMutation = useMutation({
    mutationFn: () =>
      createExitCase({ employeeId: newEmpId, exitType: newExitType, approvedLwd: newLwd }),
    onSuccess: () => {
      setShowCreateCase(false);
      invalidateAll();
    },
  });

  const clearItemMutation = useMutation({
    mutationFn: (id: string) => updateClearanceItem(id, { status: 'CLEARED' }),
    onSuccess: invalidateAll,
  });

  const waiveItemMutation = useMutation({
    mutationFn: (p: { id: string; reason: string }) => waiveClearanceItem(p.id, p.reason),
    onSuccess: invalidateAll,
  });

  const initSettlementMutation = useMutation({
    mutationFn: (exitCaseId: string) => createOrGetSettlement(exitCaseId),
    onSuccess: invalidateAll,
  });

  const addCompMutation = useMutation({
    mutationFn: (settlementId: string) =>
      addSettlementComponent(settlementId, {
        componentType: compType,
        direction: compDirection,
        description: compDesc,
        amount: Number(compAmount),
        effectiveDate: caseDetail?.approvedLwd.slice(0, 10) ?? new Date().toISOString().slice(0, 10),
        justification: compJust,
      }),
    onSuccess: () => {
      setCompDesc('');
      setCompAmount('');
      setCompJust('');
      invalidateAll();
    },
  });

  const hrReviewMutation = useMutation({
    mutationFn: (id: string) => submitSettlementHrReview(id),
    onSuccess: invalidateAll,
  });

  const financeVerifyMutation = useMutation({
    mutationFn: (id: string) => verifySettlementFinance(id),
    onSuccess: invalidateAll,
  });

  const payMutation = useMutation({
    mutationFn: (p: { id: string; amount: number }) =>
      recordSettlementPayment(p.id, {
        paymentReference: payRef,
        paidAmount: p.amount,
        paidAt: new Date().toISOString(),
      }),
    onSuccess: () => {
      setPayRef('');
      invalidateAll();
    },
  });

  const finalizeMutation = useMutation({
    mutationFn: (id: string) => finalizeSettlement(id),
    onSuccess: invalidateAll,
  });

  const closeCaseMutation = useMutation({
    mutationFn: (id: string) => closeExitCase(id),
    onSuccess: () => {
      setSelectedCaseId(null);
      invalidateAll();
    },
  });

  const rehireMutation = useMutation({
    mutationFn: (p: { exitCaseId: string; status: 'ELIGIBLE' | 'NOT_ELIGIBLE' | 'REVIEW_REQUIRED' }) =>
      setRehireEligibility(p.exitCaseId, { status: p.status, reason: 'Recorded by HR' }),
    onSuccess: invalidateAll,
  });

  const renderExitCasesTable = (rows: ExitCaseItem[]) => (
    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <table className="w-full text-left text-xs">
        <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[11px]">
          <tr>
            <th className="px-4 py-3">Case #</th>
            <th className="px-4 py-3">Employee</th>
            <th className="px-4 py-3">Exit Type</th>
            <th className="px-4 py-3">Approved LWD</th>
            <th className="px-4 py-3">Clearance</th>
            <th className="px-4 py-3">Settlement</th>
            <th className="px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map((ec) => {
            const done = ec.clearanceItems.filter(
              (c) => c.status === 'CLEARED' || c.status === 'WAIVED' || c.status === 'NOT_APPLICABLE',
            ).length;
            return (
              <tr
                key={ec.id}
                onClick={() => setSelectedCaseId(ec.id)}
                className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
              >
                <td className="px-4 py-3 font-mono font-semibold">{ec.caseNumber}</td>
                <td className="px-4 py-3 font-semibold">{ec.employee?.name ?? ec.employeeId}</td>
                <td className="px-4 py-3">{ec.exitType.replace(/_/g, ' ')}</td>
                <td className="px-4 py-3">{ec.approvedLwd.slice(0, 10)}</td>
                <td className="px-4 py-3">
                  {done}/{ec.clearanceItems.length}
                </td>
                <td className="px-4 py-3">
                  {ec.finalSettlement
                    ? `${ec.finalSettlement.status} (${ec.finalSettlement.netPayable})`
                    : 'Not Started'}
                </td>
                <td className="px-4 py-3">
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800">
                    {ec.status}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const filterClearanceByDept = (dept?: string) => {
    const all = exitCases.flatMap((ec) =>
      ec.clearanceItems
        .filter((ci) => !dept || ci.department === dept)
        .map((ci) => ({ ...ci, caseNumber: ec.caseNumber, employeeName: ec.employee?.name })),
    );
    return (
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[11px]">
            <tr>
              <th className="px-4 py-3">Case #</th>
              <th className="px-4 py-3">Employee</th>
              <th className="px-4 py-3">Department</th>
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Due</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {all.map((ci) => (
              <tr key={ci.id}>
                <td className="px-4 py-3 font-mono">{ci.caseNumber}</td>
                <td className="px-4 py-3 font-semibold">{ci.employeeName}</td>
                <td className="px-4 py-3">{ci.department}</td>
                <td className="px-4 py-3">{ci.title}</td>
                <td className="px-4 py-3">{ci.dueDate.slice(0, 10)}</td>
                <td className="px-4 py-3">{ci.status}</td>
                <td className="px-4 py-3 text-right space-x-2">
                  {(ci.status === 'PENDING' || ci.status === 'IN_PROGRESS') && (
                    <>
                      <button
                        type="button"
                        onClick={() => clearItemMutation.mutate(ci.id)}
                        className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold"
                      >
                        Clear
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          waiveItemMutation.mutate({ id: ci.id, reason: 'Waived by HR' })
                        }
                        className="px-2.5 py-1 rounded border border-amber-400 text-amber-700 text-[11px] font-semibold"
                      >
                        Waive
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <AppPageShell>
      <TabbedPage
        title="Offboarding & Exit Management"
        subtitle="Controlled exit workflow, departmental clearance, manual Full & Final settlement, and exit documents."
        actions={
          <button
            type="button"
            onClick={() => setShowCreateCase(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" /> Initiate Exit Case
          </button>
        }
        tabs={[
          {
            key: 'overview',
            label: 'Overview',
            render: () => (
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {[
                  { label: 'Resignations Received', value: overview?.resignationsReceived ?? 0 },
                  { label: 'Awaiting Approval', value: overview?.awaitingApproval ?? 0 },
                  { label: 'Serving Notice', value: overview?.servingNotice ?? 0 },
                  { label: 'Upcoming LWD (14d)', value: overview?.upcomingLwd ?? 0 },
                  { label: 'Clearance Pending', value: overview?.clearancePending ?? 0 },
                  { label: 'Exit Interviews Pending', value: overview?.exitInterviewsPending ?? 0 },
                  { label: 'KT Items Pending', value: overview?.ktPending ?? 0 },
                  { label: 'Settlements Pending', value: overview?.settlementsPending ?? 0 },
                  { label: 'Ready to Close', value: overview?.readyToClose ?? 0 },
                ].map((c) => (
                  <div
                    key={c.label}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
                  >
                    <div className="text-xs text-slate-500">{c.label}</div>
                    <div className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
                      {c.value}
                    </div>
                  </div>
                ))}
              </div>
            ),
          },
          {
            key: 'resignations',
            label: 'Resignations',
            badge: resignations.length,
            render: () => (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[11px]">
                    <tr>
                      <th className="px-4 py-3">Resignation #</th>
                      <th className="px-4 py-3">Employee</th>
                      <th className="px-4 py-3">Reason</th>
                      <th className="px-4 py-3">Proposed LWD</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Exit Case</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {resignations.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-3 font-mono font-semibold">{r.resignationNumber}</td>
                        <td className="px-4 py-3 font-semibold">{r.employee?.name ?? r.employeeId}</td>
                        <td className="px-4 py-3">{r.reason?.name}</td>
                        <td className="px-4 py-3">{r.proposedLwd.slice(0, 10)}</td>
                        <td className="px-4 py-3">{r.status}</td>
                        <td className="px-4 py-3">
                          {r.exitCase ? (
                            <button
                              type="button"
                              onClick={() => setSelectedCaseId(r.exitCase!.id)}
                              className="text-brand-600 hover:underline font-mono"
                            >
                              {r.exitCase.caseNumber}
                            </button>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ),
          },
          { key: 'cases', label: 'Exit Cases', badge: exitCases.length, render: () => renderExitCasesTable(exitCases) },
          { key: 'notice', label: 'Notice Period', render: () => renderExitCasesTable(exitCases.filter((e) => e.status === 'NOTICE')) },
          { key: 'clearance', label: 'Clearance', render: () => filterClearanceByDept() },
          { key: 'assets', label: 'Asset Returns', render: () => filterClearanceByDept('ASSETS') },
          { key: 'it', label: 'IT Deactivation', render: () => filterClearanceByDept('IT') },
          { key: 'finance', label: 'Finance Clearance', render: () => filterClearanceByDept('FINANCE') },
          {
            key: 'settlement',
            label: 'Final Settlement',
            render: () => renderExitCasesTable(exitCases),
          },
          {
            key: 'documents',
            label: 'Exit Documents',
            badge: exitLetters.length,
            render: () => (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
                {exitLetters.length === 0 ? (
                  <div className="p-6 text-xs text-slate-500">No exit documents generated yet.</div>
                ) : (
                  exitLetters.map((doc) => (
                    <div key={doc.id} className="p-4 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-semibold">{doc.documentNumber} · {doc.templateVersion?.template?.name}</div>
                        <div className="text-slate-500">{doc.createdAt.slice(0, 10)}</div>
                      </div>
                      {doc.pdfObjectId && <SecureFileLink objectId={doc.pdfObjectId} label="Download PDF" />}
                    </div>
                  ))
                )}
              </div>
            ),
          },
          {
            key: 'rehire',
            label: 'Rehire Eligibility',
            render: () => (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[11px]">
                    <tr>
                      <th className="px-4 py-3">Case #</th>
                      <th className="px-4 py-3">Employee</th>
                      <th className="px-4 py-3">Eligibility</th>
                      <th className="px-4 py-3 text-right">Set Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {exitCases.map((ec) => (
                      <tr key={ec.id}>
                        <td className="px-4 py-3 font-mono">{ec.caseNumber}</td>
                        <td className="px-4 py-3 font-semibold">{ec.employee?.name}</td>
                        <td className="px-4 py-3">{ec.rehireEligibility?.status ?? 'Not Set'}</td>
                        <td className="px-4 py-3 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => rehireMutation.mutate({ exitCaseId: ec.id, status: 'ELIGIBLE' })}
                            className="px-2 py-1 rounded bg-emerald-600 text-white text-[11px]"
                          >
                            Eligible
                          </button>
                          <button
                            type="button"
                            onClick={() => rehireMutation.mutate({ exitCaseId: ec.id, status: 'NOT_ELIGIBLE' })}
                            className="px-2 py-1 rounded bg-red-600 text-white text-[11px]"
                          >
                            Ineligible
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ),
          },
        ]}
      />

      {/* Exit Case & Manual F&F Detail Modal */}
      {selectedCaseId && caseDetail && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedCaseId(null)}
        >
          <div
            className="w-full max-w-4xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {caseDetail.caseNumber} · {caseDetail.employee?.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {caseDetail.exitType} · LWD: {caseDetail.approvedLwd.slice(0, 10)} · Status: {caseDetail.status}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedCaseId(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-6 overflow-y-auto text-xs">
              {/* Clearance Summary */}
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white mb-2">Departmental Clearance</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {caseDetail.clearanceItems.map((ci) => (
                    <div
                      key={ci.id}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between"
                    >
                      <div>
                        <div className="font-semibold">{ci.department} · {ci.title}</div>
                        <div className="text-[11px] text-slate-500">Status: {ci.status}</div>
                      </div>
                      {(ci.status === 'PENDING' || ci.status === 'IN_PROGRESS') && (
                        <button
                          type="button"
                          onClick={() => clearItemMutation.mutate(ci.id)}
                          className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Manual F&F Settlement */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-emerald-600" /> Full & Final Settlement (Manual Entry)
                  </h4>
                  {!caseDetail.finalSettlement && (
                    <button
                      type="button"
                      onClick={() => initSettlementMutation.mutate(caseDetail.id)}
                      className="px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold"
                    >
                      Create Draft Settlement
                    </button>
                  )}
                </div>

                {caseDetail.finalSettlement && (
                  <>
                    <div className="grid grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg p-3">
                      <div>
                        <div className="text-[11px] text-slate-500">Settlement #</div>
                        <div className="font-mono font-bold">{caseDetail.finalSettlement.settlementNumber}</div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Earnings</div>
                        <div className="font-bold text-emerald-600">{caseDetail.finalSettlement.currency} {caseDetail.finalSettlement.totalEarnings}</div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Deductions</div>
                        <div className="font-bold text-red-600">{caseDetail.finalSettlement.currency} {caseDetail.finalSettlement.totalDeductions}</div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Net Payable ({caseDetail.finalSettlement.status})</div>
                        <div className="font-bold">{caseDetail.finalSettlement.currency} {caseDetail.finalSettlement.netPayable}</div>
                      </div>
                    </div>

                    {/* Components List */}
                    <div className="space-y-1.5">
                      {(caseDetail.finalSettlement.components ?? []).map((c) => (
                        <div key={c.id} className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                          <div>
                            <span className={`font-semibold ${c.direction === 'EARNING' ? 'text-emerald-600' : 'text-red-600'}`}>
                              [{c.direction}]
                            </span>{' '}
                            {c.componentType.replace(/_/g, ' ')} — {c.description}
                            {c.justification && <span className="text-slate-400 ml-2">({c.justification})</span>}
                          </div>
                          <span className="font-mono font-semibold">{c.amount}</span>
                        </div>
                      ))}
                    </div>

                    {/* Add Manual Component */}
                    {(caseDetail.finalSettlement.status === 'DRAFT' || caseDetail.finalSettlement.status === 'HR_REVIEW') && (
                      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                        <select
                          value={compDirection}
                          onChange={(e) => {
                            const dir = e.target.value as 'EARNING' | 'DEDUCTION';
                            setCompDirection(dir);
                            setCompType(dir === 'EARNING' ? 'FINAL_SALARY' : 'LOAN_RECOVERY');
                          }}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5"
                        >
                          <option value="EARNING">Earning</option>
                          <option value="DEDUCTION">Deduction</option>
                        </select>
                        <select
                          value={compType}
                          onChange={(e) => setCompType(e.target.value)}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5"
                        >
                          {(compDirection === 'EARNING' ? SETTLEMENT_EARNING_TYPES : SETTLEMENT_DEDUCTION_TYPES).map((t) => (
                            <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder="Description"
                          value={compDesc}
                          onChange={(e) => setCompDesc(e.target.value)}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5"
                        />
                        <input
                          type="number"
                          placeholder="Amount"
                          value={compAmount}
                          onChange={(e) => setCompAmount(e.target.value)}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5"
                        />
                        <div className="flex gap-1">
                          <input
                            type="text"
                            placeholder="Justification"
                            value={compJust}
                            onChange={(e) => setCompJust(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5"
                          />
                          <button
                            type="button"
                            disabled={!compDesc || !compAmount || !compJust}
                            onClick={() => addCompMutation.mutate(caseDetail.finalSettlement!.id)}
                            className="px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
                          >
                            Add
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Workflow buttons */}
                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      {caseDetail.finalSettlement.status === 'DRAFT' && (
                        <button
                          type="button"
                          onClick={() => hrReviewMutation.mutate(caseDetail.finalSettlement!.id)}
                          className="px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold"
                        >
                          HR Review & Send to Finance
                        </button>
                      )}
                      {caseDetail.finalSettlement.status === 'FINANCE_VERIFICATION' && (
                        <button
                          type="button"
                          onClick={() => financeVerifyMutation.mutate(caseDetail.finalSettlement!.id)}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold"
                        >
                          Finance Verify & Submit Approval
                        </button>
                      )}
                      {caseDetail.finalSettlement.status === 'APPROVED' && (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            placeholder="Bank payment reference"
                            value={payRef}
                            onChange={(e) => setPayRef(e.target.value)}
                            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5"
                          />
                          <button
                            type="button"
                            disabled={!payRef.trim()}
                            onClick={() =>
                              payMutation.mutate({
                                id: caseDetail.finalSettlement!.id,
                                amount: Number(caseDetail.finalSettlement!.netPayable),
                              })
                            }
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold disabled:opacity-50"
                          >
                            Record Payment
                          </button>
                        </div>
                      )}
                      {caseDetail.finalSettlement.status === 'PAID' && (
                        <button
                          type="button"
                          onClick={() => finalizeMutation.mutate(caseDetail.finalSettlement!.id)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold"
                        >
                          Finalize Settlement
                        </button>
                      )}
                    </div>

                    {caseDetail.finalSettlement.approvalInstanceId && (
                      <ApprovalPanel
                        instanceId={caseDetail.finalSettlement.approvalInstanceId}
                        onUpdated={invalidateAll}
                      />
                    )}
                  </>
                )}
              </div>

              {caseDetail.status !== 'CLOSED' && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => closeCaseMutation.mutate(caseDetail.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Close Exit Case
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showCreateCase && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-red-500" /> Initiate Exit Case
              </h3>
              <button type="button" onClick={() => setShowCreateCase(false)}>Close</button>
            </div>
            <select
              value={newEmpId}
              onChange={(e) => setNewEmpId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            >
              <option value="">Select employee...</option>
              {usersList.map((u) => (
                <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
              ))}
            </select>
            <select
              value={newExitType}
              onChange={(e) => setNewExitType(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            >
              <option value="TERMINATION">Termination</option>
              <option value="END_OF_CONTRACT">End of Contract</option>
              <option value="RETIREMENT">Retirement</option>
              <option value="OTHER">Other</option>
            </select>
            <input
              type="date"
              value={newLwd}
              onChange={(e) => setNewLwd(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            />
            <button
              type="button"
              disabled={!newEmpId || createCaseMutation.isPending}
              onClick={() => createCaseMutation.mutate()}
              className="w-full py-2 rounded-lg bg-red-600 text-white font-semibold disabled:opacity-50"
            >
              Create Exit Case
            </button>
          </div>
        </div>
      )}
    </AppPageShell>
  );
};
