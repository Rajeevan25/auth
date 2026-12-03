import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Plus, Send, X, XCircle } from 'lucide-react';
import {
  cancelRequisition,
  createRequisition,
  decideRequisitionStep,
  getPositions,
  getRequisitions,
  submitRequisition,
  type HiringRequisitionItem,
  type RecruitmentLookups,
  type RequisitionHiringType,
  type RequisitionPriority,
  type RequisitionStatus,
} from '../../lib/recruitment-api';

interface Props {
  lookups?: RecruitmentLookups;
  userRole: string;
  userId: string;
}

const STATUS_BADGES: Record<RequisitionStatus, string> = {
  DRAFT: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  SUBMITTED: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300',
  IN_APPROVAL: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
  APPROVED: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
  REJECTED: 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300',
  CANCELLED: 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
};

export const RecruitmentRequisitionsTab: React.FC<Props> = ({
  lookups,
  userRole,
  userId,
}) => {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    positionId: '',
    openings: 1,
    hiringType: 'NEW_HEADCOUNT' as RequisitionHiringType,
    priority: 'MEDIUM' as RequisitionPriority,
    reason: '',
    targetJoiningDate: '',
    budgetMin: '',
    budgetMax: '',
    currency: 'LKR',
    submitImmediately: true,
  });

  const { data: positions = [] } = useQuery({
    queryKey: ['recruitment-positions-select'],
    queryFn: async () => (await getPositions({ status: 'ACTIVE' })).data.positions,
  });

  const { data: requisitions = [], isLoading } = useQuery({
    queryKey: ['recruitment-requisitions', statusFilter],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (statusFilter) params.status = statusFilter;
      return (await getRequisitions(params)).data.requisitions;
    },
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['recruitment-requisitions'] });
    queryClient.invalidateQueries({ queryKey: ['recruitment-overview'] });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      createRequisition({
        positionId: form.positionId,
        openings: Number(form.openings),
        hiringType: form.hiringType,
        priority: form.priority,
        reason: form.reason.trim(),
        targetJoiningDate: form.targetJoiningDate || null,
        budgetMin: form.budgetMin ? Number(form.budgetMin) : null,
        budgetMax: form.budgetMax ? Number(form.budgetMax) : null,
        currency: form.currency || 'LKR',
        submitImmediately: form.submitImmediately,
      }),
    onSuccess: () => {
      invalidateAll();
      setModalOpen(false);
      setErrorMsg(null);
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to create requisition';
      setErrorMsg(msg);
    },
  });

  const submitMutation = useMutation({
    mutationFn: (id: string) => submitRequisition(id),
    onSuccess: invalidateAll,
  });

  const decideMutation = useMutation({
    mutationFn: ({
      reqId,
      stepId,
      decision,
    }: {
      reqId: string;
      stepId: string;
      decision: 'APPROVED' | 'REJECTED';
    }) => decideRequisitionStep(reqId, stepId, { decision }),
    onSuccess: invalidateAll,
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      cancelRequisition(id, reason),
    onSuccess: invalidateAll,
  });

  const canDecideActiveStep = (req: HiringRequisitionItem) => {
    if (req.status !== 'IN_APPROVAL' || !req.currentStepOrder) return null;
    const step = req.approvalSteps.find((s) => s.stepOrder === req.currentStepOrder);
    if (!step || step.status !== 'PENDING') return null;

    if (userRole === 'SUPER_ADMIN' || userRole === 'ADMIN') return step;
    if (step.stepRole === 'DEPARTMENT_HEAD' && (req.department.headId === userId || userRole === 'MANAGER')) {
      return step;
    }
    if (step.stepRole === 'FINANCE_MANAGER' && userRole === 'FINANCE_MANAGER') return step;
    if (step.stepRole === 'HR_MANAGER' && userRole === 'HR_MANAGER') return step;
    return null;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        >
          <option value="">All Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="IN_APPROVAL">In Approval</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="CANCELLED">Cancelled</option>
        </select>

        <button
          type="button"
          onClick={() => {
            setErrorMsg(null);
            setForm({
              positionId: positions[0]?.id ?? '',
              openings: 1,
              hiringType: 'NEW_HEADCOUNT',
              priority: 'MEDIUM',
              reason: '',
              targetJoiningDate: '',
              budgetMin: '',
              budgetMax: '',
              currency: lookups?.departments[0]?.budgetCurrency || 'LKR',
              submitImmediately: true,
            });
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" />
          New Requisition
        </button>
      </div>

      {isLoading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Loading hiring requisitions...
        </div>
      ) : requisitions.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          No hiring requisitions found.
        </div>
      ) : (
        <div className="space-y-3">
          {requisitions.map((req) => {
            const actionableStep = canDecideActiveStep(req);
            return (
              <div
                key={req.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        {req.requisitionNumber}
                      </span>
                      <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                        {req.position.title} ({req.openings} opening{req.openings > 1 ? 's' : ''})
                      </h4>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGES[req.status]}`}
                      >
                        {req.status.replace('_', ' ')}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {req.hiringType.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      {req.reason}
                    </p>
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {req.department.name} · Requested by {req.requestedBy.name} · Priority:{' '}
                      {req.priority}
                      {req.budgetMax
                        ? ` · Budget: ${req.currency} ${req.budgetMin ?? 0}–${req.budgetMax}`
                        : ''}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {req.status === 'DRAFT' && (
                      <button
                        type="button"
                        onClick={() => submitMutation.mutate(req.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Submit
                      </button>
                    )}
                    {actionableStep && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            decideMutation.mutate({
                              reqId: req.id,
                              stepId: actionableStep.id,
                              decision: 'APPROVED',
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Approve ({actionableStep.stepRole.replace('_', ' ')})
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            decideMutation.mutate({
                              reqId: req.id,
                              stepId: actionableStep.id,
                              decision: 'REJECTED',
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      </>
                    )}
                    {['DRAFT', 'SUBMITTED', 'IN_APPROVAL'].includes(req.status) && (
                      <button
                        type="button"
                        onClick={() =>
                          cancelMutation.mutate({
                            id: req.id,
                            reason: 'Cancelled by requester/HR',
                          })
                        }
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>

                {req.approvalSteps.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    {req.approvalSteps.map((step) => (
                      <div
                        key={step.id}
                        className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs ${
                          step.status === 'APPROVED'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : step.status === 'REJECTED'
                              ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300'
                              : req.currentStepOrder === step.stepOrder
                                ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                                : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400'
                        }`}
                      >
                        <span className="font-medium">
                          {step.stepOrder}. {step.stepRole.replace('_', ' ')}
                        </span>
                        <span>({step.status})</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                Create Hiring Requisition
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
                {errorMsg}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Position *
                </label>
                <select
                  value={form.positionId}
                  onChange={(e) => setForm({ ...form, positionId: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">Select position</option>
                  {positions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} · {p.title} ({p.availableHeadcount} available)
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Openings *
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.openings}
                    onChange={(e) => setForm({ ...form, openings: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Priority
                  </label>
                  <select
                    value={form.priority}
                    onChange={(e) =>
                      setForm({ ...form, priority: e.target.value as RequisitionPriority })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Hiring Type
                </label>
                <select
                  value={form.hiringType}
                  onChange={(e) =>
                    setForm({ ...form, hiringType: e.target.value as RequisitionHiringType })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="NEW_HEADCOUNT">New Headcount</option>
                  <option value="REPLACEMENT">Replacement Hiring</option>
                  <option value="INTERNAL_TRANSFER">Internal Transfer</option>
                  <option value="TEMPORARY">Temporary Staffing</option>
                  <option value="CONTRACT">Contract Recruitment</option>
                  <option value="URGENT">Urgent Hiring</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Business Justification / Reason *
                </label>
                <textarea
                  rows={3}
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  placeholder="e.g. Business expansion for Q2 platform delivery"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={form.submitImmediately}
                  onChange={(e) =>
                    setForm({ ...form, submitImmediately: e.target.checked })
                  }
                />
                Submit for approval immediately
              </label>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={createMutation.isPending || !form.positionId || !form.reason.trim()}
                onClick={() => createMutation.mutate()}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {createMutation.isPending ? 'Creating...' : 'Create Requisition'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
