import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Send, XCircle, Building2, RefreshCw, X, ArrowRight } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { TabbedPage } from '../components/common/TabbedPage';
import { ApprovalPanel } from '../components/common/ApprovalPanel';
import {
  cancelLifecycleEvent,
  createLegalEntity,
  createLifecycleEvent,
  LegalEntityItem,
  LifecycleEventItem,
  listLegalEntities,
  listLifecycleEvents,
  retryApplyLifecycleEvent,
  submitLifecycleEvent,
} from '../lib/lifecycle-api';
import { apiClient as api } from '../lib/api';

const EVENT_TYPES = [
  'PROMOTION',
  'GRADE_CHANGE',
  'DESIGNATION_CHANGE',
  'DEPARTMENT_TRANSFER',
  'BRANCH_TRANSFER',
  'MANAGER_CHANGE',
  'ENTITY_TRANSFER',
  'TEMPORARY_ASSIGNMENT_START',
  'SECONDMENT_START',
  'STATUS_CHANGE',
  'CORRECTION',
];

const STATUS_BADGE: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  PENDING_APPROVAL: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  SCHEDULED: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300',
  APPLIED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  REJECTED: 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300',
  CANCELLED: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
  FAILED: 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300',
};

export const EmploymentHistoryPage: React.FC = () => {
  const qc = useQueryClient();
  const [selectedEvent, setSelectedEvent] = useState<LifecycleEventItem | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Create Event form state
  const [employeeId, setEmployeeId] = useState('');
  const [eventType, setEventType] = useState('DEPARTMENT_TRANSFER');
  const [effectiveDate, setEffectiveDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState('');
  const [targetEntityId, setTargetEntityId] = useState('');
  const [targetDeptId, setTargetDeptId] = useState('');
  const [targetDesigId, setTargetDesigId] = useState('');
  const [reason, setReason] = useState('');

  // Create Entity form state
  const [entityCode, setEntityCode] = useState('');
  const [entityName, setEntityName] = useState('');
  const [entityCurrency, setEntityCurrency] = useState('LKR');

  const { data: events = [], isLoading } = useQuery<LifecycleEventItem[]>({
    queryKey: ['lifecycle-events'],
    queryFn: () => listLifecycleEvents().then((r) => r.data.data),
  });

  const { data: entities = [] } = useQuery<LegalEntityItem[]>({
    queryKey: ['legal-entities'],
    queryFn: () => listLegalEntities(true).then((r) => r.data.data),
  });

  const { data: usersList = [] } = useQuery<Array<{ id: string; name: string; email: string }>>({
    queryKey: ['users-lookup'],
    queryFn: () =>
      api
        .get('/users?limit=100')
        .then((r) => {
          const list = r.data?.users ?? r.data?.data?.users ?? r.data?.data;
          return Array.isArray(list) ? list : [];
        }),
  });

  const { data: deptsList = [] } = useQuery<Array<{ id: string; name: string }>>({
    queryKey: ['departments-lookup'],
    queryFn: () =>
      api
        .get('/departments')
        .then((r) => {
          const list = r.data?.departments ?? r.data?.data;
          return Array.isArray(list) ? list : [];
        }),
  });

  const { data: desigsList = [] } = useQuery<Array<{ id: string; name: string }>>({
    queryKey: ['designations-lookup'],
    queryFn: () =>
      api
        .get('/designations')
        .then((r) => {
          const list = r.data?.designations ?? r.data?.data;
          return Array.isArray(list) ? list : [];
        }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createLifecycleEvent({
        employeeId,
        eventType,
        effectiveDate,
        endDate: endDate || undefined,
        proposed: {
          ...(targetEntityId ? { legalEntityId: targetEntityId } : {}),
          ...(targetDeptId ? { departmentId: targetDeptId } : {}),
          ...(targetDesigId ? { designationId: targetDesigId } : {}),
        },
        reason: reason || undefined,
        ...(eventType === 'ENTITY_TRANSFER' ? { serviceContinuity: 'CONTINUOUS' as const } : {}),
      }),
    onSuccess: () => {
      setShowCreateModal(false);
      setReason('');
      qc.invalidateQueries({ queryKey: ['lifecycle-events'] });
    },
  });

  const submitMutation = useMutation({
    mutationFn: (id: string) => submitLifecycleEvent(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['lifecycle-events'] }),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => cancelLifecycleEvent(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['lifecycle-events'] }),
  });

  const retryMutation = useMutation({
    mutationFn: (id: string) => retryApplyLifecycleEvent(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['lifecycle-events'] }),
  });

  const createEntityMutation = useMutation({
    mutationFn: () =>
      createLegalEntity({
        code: entityCode.trim().toUpperCase(),
        legalName: entityName.trim(),
        baseCurrency: entityCurrency,
      }),
    onSuccess: () => {
      setEntityCode('');
      setEntityName('');
      qc.invalidateQueries({ queryKey: ['legal-entities'] });
    },
  });

  const renderEventsTable = (rows: LifecycleEventItem[]) => {
    if (isLoading) {
      return <div className="text-sm text-slate-500 py-6">Loading lifecycle events...</div>;
    }
    if (rows.length === 0) {
      return (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
          No lifecycle events match this filter.
        </div>
      );
    }

    return (
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 uppercase text-[11px]">
            <tr>
              <th className="px-4 py-3">Event #</th>
              <th className="px-4 py-3">Employee</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Effective Date</th>
              <th className="px-4 py-3">Legal Entity</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map((ev) => (
              <tr
                key={ev.id}
                onClick={() => setSelectedEvent(ev)}
                className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
              >
                <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white">
                  {ev.eventNumber}
                </td>
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {ev.employee?.name ?? ev.employeeId}
                  </div>
                  <div className="text-[11px] text-slate-500">{ev.employee?.email}</div>
                </td>
                <td className="px-4 py-3 font-medium">{ev.eventType.replace(/_/g, ' ')}</td>
                <td className="px-4 py-3">{ev.effectiveDate.slice(0, 10)}</td>
                <td className="px-4 py-3">{ev.legalEntity?.code ?? '—'}</td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      STATUS_BADGE[ev.status] ?? ''
                    }`}
                  >
                    {ev.status}
                  </span>
                </td>
                <td
                  className="px-4 py-3 text-right space-x-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  {ev.status === 'DRAFT' && (
                    <button
                      type="button"
                      onClick={() => submitMutation.mutate(ev.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-brand-600 text-white text-[11px] font-semibold"
                    >
                      <Send className="w-3 h-3" /> Submit
                    </button>
                  )}
                  {ev.status === 'FAILED' && (
                    <button
                      type="button"
                      onClick={() => retryMutation.mutate(ev.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-600 text-white text-[11px] font-semibold"
                    >
                      <RefreshCw className="w-3 h-3" /> Retry
                    </button>
                  )}
                  {(ev.status === 'DRAFT' || ev.status === 'PENDING_APPROVAL' || ev.status === 'SCHEDULED') && (
                    <button
                      type="button"
                      onClick={() => cancelMutation.mutate(ev.id)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px]"
                    >
                      <XCircle className="w-3 h-3" /> Cancel
                    </button>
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
        title="Employment History & Lifecycle Events"
        subtitle="Effective-dated employment records, multi-entity transfers, and approval-driven changes."
        actions={
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" /> New Lifecycle Event
          </button>
        }
        tabs={[
          {
            key: 'all',
            label: 'All Events',
            badge: events.length,
            render: () => renderEventsTable(events),
          },
          {
            key: 'pending',
            label: 'Pending Approval',
            badge: events.filter((e) => e.status === 'PENDING_APPROVAL').length,
            render: () =>
              renderEventsTable(events.filter((e) => e.status === 'PENDING_APPROVAL')),
          },
          {
            key: 'scheduled',
            label: 'Scheduled (Future)',
            badge: events.filter((e) => e.status === 'SCHEDULED').length,
            render: () => renderEventsTable(events.filter((e) => e.status === 'SCHEDULED')),
          },
          {
            key: 'failed',
            label: 'Failed',
            badge: events.filter((e) => e.status === 'FAILED').length,
            render: () => renderEventsTable(events.filter((e) => e.status === 'FAILED')),
          },
          {
            key: 'entities',
            label: 'Legal Entities',
            badge: entities.length,
            render: () => (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-3">
                  {entities.map((ent) => (
                    <div
                      key={ent.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-brand-50 dark:bg-brand-950 text-brand-600">
                          <Building2 className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-slate-900 dark:text-white">
                            {ent.legalName}{' '}
                            {ent.isDefault && (
                              <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] bg-emerald-100 text-emerald-800">
                                Default
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500">
                            Code: {ent.code} · {ent.country} · {ent.baseCurrency} · {ent.timezone}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 h-fit">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Add Legal Entity
                  </h3>
                  <input
                    type="text"
                    placeholder="Code (e.g. LK-HOLD)"
                    value={entityCode}
                    onChange={(e) => setEntityCode(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Legal Name"
                    value={entityName}
                    onChange={(e) => setEntityName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Base Currency (e.g. LKR)"
                    value={entityCurrency}
                    onChange={(e) => setEntityCurrency(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    disabled={!entityCode.trim() || !entityName.trim() || createEntityMutation.isPending}
                    onClick={() => createEntityMutation.mutate()}
                    className="w-full py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    Create Legal Entity
                  </button>
                </div>
              </div>
            ),
          },
        ]}
      />

      {selectedEvent && (() => {
        const prev = (selectedEvent.previousJson ?? {}) as Record<string, unknown>;
        const prop = (selectedEvent.proposedJson ?? {}) as Record<string, unknown>;

        const resolveValue = (key: string, val: unknown): string => {
          if (val === null || val === undefined || val === '') return '—';
          const str = String(val);
          if (key === 'legalEntityId' && Array.isArray(entities)) {
            const ent = entities.find((e) => e.id === str);
            return ent ? `${ent.legalName} (${ent.code})` : str;
          }
          if (key === 'departmentId' && Array.isArray(deptsList)) {
            return deptsList.find((d) => d.id === str)?.name ?? str;
          }
          if (key === 'designationId' && Array.isArray(desigsList)) {
            return desigsList.find((d) => d.id === str)?.name ?? str;
          }
          if (key === 'managerId' && Array.isArray(usersList)) {
            return usersList.find((u) => u.id === str)?.name ?? str;
          }
          if (key === 'employmentType' || key === 'employmentStatus') {
            return str.replace(/_/g, ' ');
          }
          return str;
        };

        const FIELD_LABELS: Array<{ key: string; label: string }> = [
          { key: 'legalEntityId', label: 'Legal Entity' },
          { key: 'departmentId', label: 'Department' },
          { key: 'designationId', label: 'Designation' },
          { key: 'gradeId', label: 'Job Grade' },
          { key: 'managerId', label: 'Reporting Manager' },
          { key: 'employmentType', label: 'Employment Type' },
          { key: 'employmentStatus', label: 'Employment Status' },
        ];

        const visibleRows = FIELD_LABELS.filter(
          ({ key }) => prev[key] !== undefined || prop[key] !== undefined,
        );

        return (
          <div
            className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setSelectedEvent(null)}
          >
            <div
              className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400">
                      {selectedEvent.eventNumber}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        STATUS_BADGE[selectedEvent.status] ?? ''
                      }`}
                    >
                      {selectedEvent.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1">
                    {selectedEvent.eventType.replace(/_/g, ' ')}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {selectedEvent.employee?.name ?? selectedEvent.employeeId}
                    {selectedEvent.employee?.email ? ` (${selectedEvent.employee.email})` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedEvent(null)}
                  aria-label="Close dialog"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <div className="p-6 space-y-5 overflow-y-auto">
                {selectedEvent.failureReason && (
                  <div className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-3 text-xs text-red-700 dark:text-red-300">
                    <strong>Apply Failed:</strong> {selectedEvent.failureReason}
                  </div>
                )}

                {/* Summary metadata */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 p-3">
                    <div className="text-[11px] text-slate-500">Effective Date</div>
                    <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                      {selectedEvent.effectiveDate.slice(0, 10)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 p-3">
                    <div className="text-[11px] text-slate-500">Legal Entity</div>
                    <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                      {selectedEvent.legalEntity?.legalName ?? '—'}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 p-3">
                    <div className="text-[11px] text-slate-500">Created</div>
                    <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                      {new Date(selectedEvent.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>

                {selectedEvent.reason && (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Reason: </span>
                    <span className="text-slate-600 dark:text-slate-400">{selectedEvent.reason}</span>
                  </div>
                )}

                {/* Human-readable field comparison */}
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                    Employment Details
                  </h4>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-[11px]">
                        <tr>
                          <th className="px-3.5 py-2 text-left font-semibold">Field</th>
                          <th className="px-3.5 py-2 text-left font-semibold">Previous</th>
                          <th className="px-3.5 py-2 text-left font-semibold">New / Proposed</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {visibleRows.map(({ key, label }) => {
                          const prevStr = resolveValue(key, prev[key]);
                          const propStr = resolveValue(key, prop[key] !== undefined ? prop[key] : prev[key]);
                          const changed = prop[key] !== undefined && prev[key] !== prop[key];
                          return (
                            <tr key={key} className={changed ? 'bg-brand-50/40 dark:bg-brand-950/20' : ''}>
                              <td className="px-3.5 py-2.5 font-medium text-slate-700 dark:text-slate-300">
                                {label}
                              </td>
                              <td className="px-3.5 py-2.5 text-slate-500 dark:text-slate-400">
                                {prevStr}
                              </td>
                              <td className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-white">
                                <span className="inline-flex items-center gap-1.5">
                                  {changed && <ArrowRight className="w-3 h-3 text-brand-600 shrink-0" />}
                                  {propStr}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {selectedEvent.approvalInstanceId && (
                  <ApprovalPanel
                    instanceId={selectedEvent.approvalInstanceId}
                    onUpdated={() => qc.invalidateQueries({ queryKey: ['lifecycle-events'] })}
                  />
                )}
              </div>

              {/* Footer actions */}
              <div className="flex items-center justify-between gap-2 px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
                <div className="flex items-center gap-2">
                  {selectedEvent.status === 'DRAFT' && (
                    <button
                      type="button"
                      disabled={submitMutation.isPending}
                      onClick={() => {
                        submitMutation.mutate(selectedEvent.id);
                        setSelectedEvent(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
                    >
                      <Send className="w-3.5 h-3.5" /> Submit for Approval
                    </button>
                  )}
                  {selectedEvent.status === 'FAILED' && (
                    <button
                      type="button"
                      disabled={retryMutation.isPending}
                      onClick={() => {
                        retryMutation.mutate(selectedEvent.id);
                        setSelectedEvent(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Retry Apply
                    </button>
                  )}
                  {(selectedEvent.status === 'DRAFT' ||
                    selectedEvent.status === 'PENDING_APPROVAL' ||
                    selectedEvent.status === 'SCHEDULED') && (
                    <button
                      type="button"
                      disabled={cancelMutation.isPending}
                      onClick={() => {
                        cancelMutation.mutate(selectedEvent.id);
                        setSelectedEvent(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Cancel Event
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedEvent(null)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Create Lifecycle Event
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-xs text-slate-500"
              >
                Close
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Employee</label>
                <select
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                >
                  <option value="">Select employee...</option>
                  {usersList.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Event Type</label>
                  <select
                    value={eventType}
                    onChange={(e) => setEventType(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  >
                    {EVENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Effective Date</label>
                  <input
                    type="date"
                    value={effectiveDate}
                    onChange={(e) => setEffectiveDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  />
                </div>
              </div>

              {(eventType === 'TEMPORARY_ASSIGNMENT_START' || eventType === 'SECONDMENT_START') && (
                <div>
                  <label className="block font-semibold mb-1">End Date</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold mb-1">Legal Entity (optional)</label>
                <select
                  value={targetEntityId}
                  onChange={(e) => setTargetEntityId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                >
                  <option value="">Keep current</option>
                  {entities.map((ent) => (
                    <option key={ent.id} value={ent.id}>
                      {ent.legalName} ({ent.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">New Department (optional)</label>
                  <select
                    value={targetDeptId}
                    onChange={(e) => setTargetDeptId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  >
                    <option value="">Keep current</option>
                    {deptsList.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">New Designation (optional)</label>
                  <select
                    value={targetDesigId}
                    onChange={(e) => setTargetDesigId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  >
                    <option value="">Keep current</option>
                    {desigsList.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Reason</label>
                <textarea
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
              </div>

              <button
                type="button"
                disabled={!employeeId || !effectiveDate || createMutation.isPending}
                onClick={() => createMutation.mutate()}
                className="w-full py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-semibold disabled:opacity-50"
              >
                {createMutation.isPending ? 'Creating...' : 'Create Draft Event'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppPageShell>
  );
};
