import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, ArrowLeftRight } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { TabbedPage } from '../components/common/TabbedPage';
import { SecureFileLink } from '../components/common/SecureFileLink';
import {
  createPromotionRequest,
  createTransferRequest,
  LegalEntityItem,
  LifecycleEventItem,
  listGeneratedLetters,
  listLegalEntities,
  listLifecycleEvents,
  listSalaryGrades,
  SalaryGradeItem,
} from '../lib/lifecycle-api';
import { apiClient as api } from '../lib/api';

const PROMO_TYPES = new Set(['PROMOTION', 'GRADE_CHANGE', 'DESIGNATION_CHANGE']);
const TRANSFER_TYPES = new Set([
  'DEPARTMENT_TRANSFER',
  'BRANCH_TRANSFER',
  'MANAGER_CHANGE',
  'ENTITY_TRANSFER',
]);
const TEMP_TYPES = new Set(['TEMPORARY_ASSIGNMENT_START', 'SECONDMENT_START']);

export const PromotionsTransfersPage: React.FC = () => {
  const qc = useQueryClient();
  const [modalMode, setModalMode] = useState<'promotion' | 'transfer' | null>(null);

  const [employeeId, setEmployeeId] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState('');
  const [transferType, setTransferType] = useState<
    | 'DEPARTMENT_TRANSFER'
    | 'BRANCH_TRANSFER'
    | 'MANAGER_CHANGE'
    | 'ENTITY_TRANSFER'
    | 'TEMPORARY_ASSIGNMENT_START'
    | 'SECONDMENT_START'
  >('DEPARTMENT_TRANSFER');
  const [proposedDesignationId, setProposedDesignationId] = useState('');
  const [proposedGradeId, setProposedGradeId] = useState('');
  const [proposedDepartmentId, setProposedDepartmentId] = useState('');
  const [proposedEntityId, setProposedEntityId] = useState('');
  const [proposedBasicSalary, setProposedBasicSalary] = useState('');
  const [proposedGrossSalary, setProposedGrossSalary] = useState('');
  const [reason, setReason] = useState('');

  const { data: events = [] } = useQuery<LifecycleEventItem[]>({
    queryKey: ['lifecycle-events'],
    queryFn: () => listLifecycleEvents().then((r) => r.data.data),
  });

  const { data: grades = [] } = useQuery<SalaryGradeItem[]>({
    queryKey: ['salary-grades'],
    queryFn: () => listSalaryGrades().then((r) => r.data.data),
  });

  const { data: entities = [] } = useQuery<LegalEntityItem[]>({
    queryKey: ['legal-entities'],
    queryFn: () => listLegalEntities().then((r) => r.data.data),
  });

  const { data: letters = [] } = useQuery({
    queryKey: ['lifecycle-letters'],
    queryFn: () => listGeneratedLetters('LifecycleEvent').then((r) => r.data.data),
  });

  const { data: usersList = [] } = useQuery<Array<{ id: string; name: string; email: string }>>({
    queryKey: ['users-lookup'],
    queryFn: () =>
      api.get('/users?limit=100').then((r) => {
        const list = r.data?.users ?? r.data?.data?.users ?? r.data?.data;
        return Array.isArray(list) ? list : [];
      }),
  });

  const { data: deptsList = [] } = useQuery<Array<{ id: string; name: string }>>({
    queryKey: ['departments-lookup'],
    queryFn: () =>
      api.get('/departments').then((r) => {
        const list = r.data?.departments ?? r.data?.data;
        return Array.isArray(list) ? list : [];
      }),
  });

  const { data: desigsList = [] } = useQuery<Array<{ id: string; name: string }>>({
    queryKey: ['designations-lookup'],
    queryFn: () =>
      api.get('/designations').then((r) => {
        const list = r.data?.designations ?? r.data?.data;
        return Array.isArray(list) ? list : [];
      }),
  });

  const promoMutation = useMutation({
    mutationFn: () =>
      createPromotionRequest({
        employeeId,
        effectiveDate,
        proposedDesignationId: proposedDesignationId || undefined,
        proposedGradeId: proposedGradeId || undefined,
        proposedDepartmentId: proposedDepartmentId || undefined,
        proposedBasicSalary: proposedBasicSalary ? Number(proposedBasicSalary) : undefined,
        proposedGrossSalary: proposedGrossSalary ? Number(proposedGrossSalary) : undefined,
        reason,
        submitImmediately: true,
      }),
    onSuccess: () => {
      setModalMode(null);
      setReason('');
      qc.invalidateQueries({ queryKey: ['lifecycle-events'] });
    },
  });

  const transferMutation = useMutation({
    mutationFn: () =>
      createTransferRequest({
        employeeId,
        eventType: transferType,
        effectiveDate,
        endDate: endDate || undefined,
        proposedLegalEntityId: proposedEntityId || undefined,
        proposedDepartmentId: proposedDepartmentId || undefined,
        serviceContinuity: transferType === 'ENTITY_TRANSFER' ? 'CONTINUOUS' : undefined,
        reason,
        submitImmediately: true,
      }),
    onSuccess: () => {
      setModalMode(null);
      setReason('');
      qc.invalidateQueries({ queryKey: ['lifecycle-events'] });
    },
  });

  const renderTable = (rows: LifecycleEventItem[]) => (
    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <table className="w-full text-left text-xs">
        <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[11px]">
          <tr>
            <th className="px-4 py-3">Event #</th>
            <th className="px-4 py-3">Employee</th>
            <th className="px-4 py-3">Type</th>
            <th className="px-4 py-3">Effective</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Reason</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {rows.length === 0 ? (
            <tr>
              <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                No requests in this view.
              </td>
            </tr>
          ) : (
            rows.map((ev) => (
              <tr key={ev.id}>
                <td className="px-4 py-3 font-mono font-semibold">{ev.eventNumber}</td>
                <td className="px-4 py-3 font-semibold">{ev.employee?.name ?? ev.employeeId}</td>
                <td className="px-4 py-3">{ev.eventType.replace(/_/g, ' ')}</td>
                <td className="px-4 py-3">{ev.effectiveDate.slice(0, 10)}</td>
                <td className="px-4 py-3">
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800">
                    {ev.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-500 truncate max-w-xs">{ev.reason ?? '—'}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );

  const promotions = events.filter((e) => PROMO_TYPES.has(e.eventType));
  const transfers = events.filter((e) => TRANSFER_TYPES.has(e.eventType));
  const temporaries = events.filter((e) => TEMP_TYPES.has(e.eventType));

  return (
    <AppPageShell>
      <TabbedPage
        title="Promotions & Transfers"
        subtitle="Approval-driven promotions, grade/salary changes, department/entity transfers, and temporary assignments."
        actions={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setModalMode('promotion')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
            >
              <Award className="w-4 h-4" /> Request Promotion
            </button>
            <button
              type="button"
              onClick={() => setModalMode('transfer')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            >
              <ArrowLeftRight className="w-4 h-4" /> Request Transfer
            </button>
          </div>
        }
        tabs={[
          {
            key: 'overview',
            label: 'Overview',
            render: () => (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                {[
                  { label: 'Promotions', value: promotions.length },
                  { label: 'Transfers', value: transfers.length },
                  { label: 'Temporary / Secondments', value: temporaries.length },
                  {
                    label: 'Pending Approval',
                    value: events.filter((e) => e.status === 'PENDING_APPROVAL').length,
                  },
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
          { key: 'promotions', label: 'Promotion Requests', badge: promotions.length, render: () => renderTable(promotions) },
          { key: 'transfers', label: 'Transfer Requests', badge: transfers.length, render: () => renderTable(transfers) },
          { key: 'temporary', label: 'Temporary Assignments', badge: temporaries.length, render: () => renderTable(temporaries) },
          {
            key: 'pending',
            label: 'Pending Approvals',
            render: () => renderTable(events.filter((e) => e.status === 'PENDING_APPROVAL')),
          },
          {
            key: 'scheduled',
            label: 'Scheduled',
            render: () => renderTable(events.filter((e) => e.status === 'SCHEDULED')),
          },
          {
            key: 'letters',
            label: 'Letters',
            badge: letters.length,
            render: () => (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
                {letters.length === 0 ? (
                  <div className="p-6 text-xs text-slate-500">No promotion or transfer letters issued yet.</div>
                ) : (
                  letters.map((doc) => (
                    <div key={doc.id} className="p-4 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {doc.documentNumber} · {doc.templateVersion?.template?.name ?? 'Letter'}
                        </div>
                        <div className="text-slate-500">{doc.createdAt.slice(0, 10)}</div>
                      </div>
                      {doc.pdfObjectId && (
                        <SecureFileLink objectId={doc.pdfObjectId} label="Download PDF" />
                      )}
                    </div>
                  ))
                )}
              </div>
            ),
          },
        ]}
      />

      {modalMode && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold">
                {modalMode === 'promotion' ? 'Request Promotion' : 'Request Transfer'}
              </h3>
              <button type="button" onClick={() => setModalMode(null)}>Close</button>
            </div>

            <select
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            >
              <option value="">Select employee...</option>
              {usersList.map((u) => (
                <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              />
              {modalMode === 'transfer' && (
                <select
                  value={transferType}
                  onChange={(e) => setTransferType(e.target.value as typeof transferType)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                >
                  <option value="DEPARTMENT_TRANSFER">Department Transfer</option>
                  <option value="BRANCH_TRANSFER">Branch Transfer</option>
                  <option value="MANAGER_CHANGE">Reporting Manager Change</option>
                  <option value="ENTITY_TRANSFER">Legal Entity Transfer</option>
                  <option value="TEMPORARY_ASSIGNMENT_START">Temporary Assignment</option>
                  <option value="SECONDMENT_START">Secondment</option>
                </select>
              )}
            </div>

            {modalMode === 'transfer' &&
              (transferType === 'TEMPORARY_ASSIGNMENT_START' ||
                transferType === 'SECONDMENT_START') && (
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
              )}

            {modalMode === 'promotion' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={proposedDesignationId}
                    onChange={(e) => setProposedDesignationId(e.target.value)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  >
                    <option value="">New designation...</option>
                    {desigsList.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                  <select
                    value={proposedGradeId}
                    onChange={(e) => setProposedGradeId(e.target.value)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  >
                    <option value="">New job grade...</option>
                    {grades.map((g) => (
                      <option key={g.id} value={g.id}>{g.name} (Rank {g.rank})</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    placeholder="Proposed Basic Salary"
                    value={proposedBasicSalary}
                    onChange={(e) => setProposedBasicSalary(e.target.value)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  />
                  <input
                    type="number"
                    placeholder="Proposed Gross Salary"
                    value={proposedGrossSalary}
                    onChange={(e) => setProposedGrossSalary(e.target.value)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  />
                </div>
              </>
            )}

            {modalMode === 'transfer' && (
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={proposedDepartmentId}
                  onChange={(e) => setProposedDepartmentId(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                >
                  <option value="">Target department...</option>
                  {deptsList.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
                <select
                  value={proposedEntityId}
                  onChange={(e) => setProposedEntityId(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                >
                  <option value="">Target legal entity...</option>
                  {entities.map((ent) => (
                    <option key={ent.id} value={ent.id}>{ent.legalName}</option>
                  ))}
                </select>
              </div>
            )}

            <textarea
              rows={2}
              placeholder="Reason / justification..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            />

            <button
              type="button"
              disabled={!employeeId || !reason.trim() || promoMutation.isPending || transferMutation.isPending}
              onClick={() =>
                modalMode === 'promotion' ? promoMutation.mutate() : transferMutation.mutate()
              }
              className="w-full py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
            >
              Submit for Approval
            </button>
          </div>
        </div>
      )}
    </AppPageShell>
  );
};
