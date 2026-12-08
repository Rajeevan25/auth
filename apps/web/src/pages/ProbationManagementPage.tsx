import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { TabbedPage } from '../components/common/TabbedPage';
import { SecureFileLink } from '../components/common/SecureFileLink';
import {
  createProbationPolicy,
  decideProbation,
  getProbationOverview,
  listGeneratedLetters,
  listProbationPolicies,
  listProbationRecords,
  listUpcomingProbationReviews,
  ProbationPolicyItem,
  ProbationRecordItem,
  ProbationReviewItem,
  startProbation,
  submitHrProbationReview,
  submitManagerProbationAssessment,
} from '../lib/lifecycle-api';
import { apiClient as api } from '../lib/api';

export const ProbationManagementPage: React.FC = () => {
  const qc = useQueryClient();
  const [showStartModal, setShowStartModal] = useState(false);
  const [startEmployeeId, setStartEmployeeId] = useState('');
  const [startMonths, setStartMonths] = useState(3);

  const [selectedReview, setSelectedReview] = useState<ProbationReviewItem | null>(null);
  const [assessSummary, setAssessSummary] = useState('');
  const [assessRating, setAssessRating] = useState(4);
  const [assessRec, setAssessRec] = useState<'CONFIRM' | 'EXTEND' | 'NOT_CONFIRM'>('CONFIRM');

  const [policyName, setPolicyName] = useState('');
  const [policyMonths, setPolicyMonths] = useState(3);

  const { data: overview } = useQuery({
    queryKey: ['probation-overview'],
    queryFn: () => getProbationOverview().then((r) => r.data.data),
  });

  const { data: records = [] } = useQuery<ProbationRecordItem[]>({
    queryKey: ['probation-records'],
    queryFn: () => listProbationRecords().then((r) => r.data.data),
  });

  const { data: upcoming = [] } = useQuery<ProbationReviewItem[]>({
    queryKey: ['probation-upcoming'],
    queryFn: () => listUpcomingProbationReviews(45).then((r) => r.data.data),
  });

  const { data: policies = [] } = useQuery<ProbationPolicyItem[]>({
    queryKey: ['probation-policies'],
    queryFn: () => listProbationPolicies().then((r) => r.data.data),
  });

  const { data: letters = [] } = useQuery({
    queryKey: ['probation-letters'],
    queryFn: () => listGeneratedLetters('ProbationRecord').then((r) => r.data.data),
  });

  const { data: usersList = [] } = useQuery<Array<{ id: string; name: string; email: string }>>({
    queryKey: ['users-lookup'],
    queryFn: () =>
      api.get('/users?limit=100').then((r) => {
        const list = r.data?.users ?? r.data?.data?.users ?? r.data?.data;
        return Array.isArray(list) ? list : [];
      }),
  });

  const startMutation = useMutation({
    mutationFn: () => startProbation({ employeeId: startEmployeeId, durationMonths: startMonths }),
    onSuccess: () => {
      setShowStartModal(false);
      qc.invalidateQueries({ queryKey: ['probation-records'] });
      qc.invalidateQueries({ queryKey: ['probation-overview'] });
      qc.invalidateQueries({ queryKey: ['probation-upcoming'] });
    },
  });

  const managerAssessMutation = useMutation({
    mutationFn: () =>
      submitManagerProbationAssessment(selectedReview!.id, {
        summary: assessSummary,
        performanceRating: assessRating,
        recommendation: assessRec,
      }),
    onSuccess: () => {
      setSelectedReview(null);
      setAssessSummary('');
      qc.invalidateQueries({ queryKey: ['probation-upcoming'] });
      qc.invalidateQueries({ queryKey: ['probation-records'] });
    },
  });

  const hrReviewMutation = useMutation({
    mutationFn: (rev: ProbationReviewItem) =>
      submitHrProbationReview(rev.id, {
        notes: 'HR reviewed and cleared for decision',
        recommendation: (rev.recommendation as 'CONFIRM' | 'EXTEND' | 'NOT_CONFIRM') ?? 'CONFIRM',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['probation-upcoming'] });
      qc.invalidateQueries({ queryKey: ['probation-records'] });
    },
  });

  const decideMutation = useMutation({
    mutationFn: (p: { recordId: string; decision: 'CONFIRM' | 'EXTEND' | 'NOT_CONFIRM' }) =>
      decideProbation(p.recordId, { decision: p.decision }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['probation-records'] });
      qc.invalidateQueries({ queryKey: ['probation-overview'] });
    },
  });

  const createPolicyMutation = useMutation({
    mutationFn: () => createProbationPolicy({ name: policyName, durationMonths: policyMonths }),
    onSuccess: () => {
      setPolicyName('');
      qc.invalidateQueries({ queryKey: ['probation-policies'] });
    },
  });

  const renderRecordsTable = (rows: ProbationRecordItem[], showDecide = false) => (
    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <table className="w-full text-left text-xs">
        <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[11px]">
          <tr>
            <th className="px-4 py-3">Employee</th>
            <th className="px-4 py-3">Department</th>
            <th className="px-4 py-3">Start</th>
            <th className="px-4 py-3">Current End</th>
            <th className="px-4 py-3">Extensions</th>
            <th className="px-4 py-3">Status</th>
            {showDecide && <th className="px-4 py-3 text-right">Decision</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map((rec) => (
            <tr key={rec.id}>
              <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                {rec.employee?.name ?? rec.employeeId}
              </td>
              <td className="px-4 py-3">{rec.employee?.department?.name ?? '—'}</td>
              <td className="px-4 py-3">{rec.startDate.slice(0, 10)}</td>
              <td className="px-4 py-3">{rec.currentEndDate.slice(0, 10)}</td>
              <td className="px-4 py-3">{rec.extensionsCount}</td>
              <td className="px-4 py-3">
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800">
                  {rec.status}
                </span>
              </td>
              {showDecide && (
                <td className="px-4 py-3 text-right space-x-2">
                  {(rec.status === 'ACTIVE' || rec.status === 'EXTENDED') && (
                    <>
                      <button
                        type="button"
                        onClick={() => decideMutation.mutate({ recordId: rec.id, decision: 'CONFIRM' })}
                        className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => decideMutation.mutate({ recordId: rec.id, decision: 'EXTEND' })}
                        className="px-2.5 py-1 rounded bg-amber-600 text-white text-[11px] font-semibold"
                      >
                        Extend
                      </button>
                    </>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const renderReviewsTable = (rows: ProbationReviewItem[], mode: 'upcoming' | 'manager' | 'hr') => (
    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <table className="w-full text-left text-xs">
        <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[11px]">
          <tr>
            <th className="px-4 py-3">Employee</th>
            <th className="px-4 py-3">Milestone</th>
            <th className="px-4 py-3">Due Date</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Recommendation</th>
            <th className="px-4 py-3 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map((rev) => (
            <tr key={rev.id}>
              <td className="px-4 py-3 font-semibold">{rev.employee?.name ?? rev.recordId}</td>
              <td className="px-4 py-3">{rev.milestoneLabel}</td>
              <td className="px-4 py-3">{rev.dueDate.slice(0, 10)}</td>
              <td className="px-4 py-3">{rev.status}</td>
              <td className="px-4 py-3">{rev.recommendation ?? '—'}</td>
              <td className="px-4 py-3 text-right">
                {mode !== 'hr' && rev.status === 'SCHEDULED' && (
                  <button
                    type="button"
                    onClick={() => setSelectedReview(rev)}
                    className="px-2.5 py-1 rounded bg-brand-600 text-white text-[11px] font-semibold"
                  >
                    Assess
                  </button>
                )}
                {mode === 'hr' && rev.status === 'MANAGER_SUBMITTED' && (
                  <button
                    type="button"
                    onClick={() => hrReviewMutation.mutate(rev)}
                    className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold"
                  >
                    HR Verify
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
        title="Probation Management"
        subtitle="Track 30/60/90-day probation reviews, manager & HR assessments, confirmations, and extensions."
        actions={
          <button
            type="button"
            onClick={() => setShowStartModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" /> Start Probation
          </button>
        }
        tabs={[
          {
            key: 'overview',
            label: 'Probation Overview',
            render: () => (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  { label: 'Active Probation', value: overview?.active ?? 0, icon: Clock },
                  { label: 'Extended', value: overview?.extended ?? 0, icon: AlertTriangle },
                  { label: 'Due in 14 Days', value: overview?.dueSoon ?? 0, icon: Clock },
                  { label: 'Overdue Reviews', value: overview?.overdueReviews ?? 0, icon: AlertTriangle },
                  { label: 'Confirmed', value: overview?.confirmed ?? 0, icon: CheckCircle2 },
                ].map((c) => {
                  const Icon = c.icon;
                  return (
                    <div
                      key={c.label}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
                    >
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>{c.label}</span>
                        <Icon className="w-4 h-4 text-brand-500" />
                      </div>
                      <div className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
                        {c.value}
                      </div>
                    </div>
                  );
                })}
              </div>
            ),
          },
          {
            key: 'active',
            label: 'Employees on Probation',
            badge: records.filter((r) => r.status === 'ACTIVE' || r.status === 'EXTENDED').length,
            render: () =>
              renderRecordsTable(
                records.filter((r) => r.status === 'ACTIVE' || r.status === 'EXTENDED'),
              ),
          },
          {
            key: 'upcoming',
            label: 'Upcoming Review Dates',
            badge: upcoming.length,
            render: () => renderReviewsTable(upcoming, 'upcoming'),
          },
          {
            key: 'manager',
            label: 'Manager Assessments',
            render: () =>
              renderReviewsTable(
                upcoming.filter((r) => r.status === 'SCHEDULED'),
                'manager',
              ),
          },
          {
            key: 'hr',
            label: 'HR Reviews',
            render: () =>
              renderReviewsTable(
                upcoming.filter((r) => r.status === 'MANAGER_SUBMITTED'),
                'hr',
              ),
          },
          {
            key: 'confirmations',
            label: 'Confirmation Approvals',
            render: () =>
              renderRecordsTable(
                records.filter((r) => r.status === 'ACTIVE' || r.status === 'EXTENDED'),
                true,
              ),
          },
          {
            key: 'extensions',
            label: 'Extension Requests',
            render: () =>
              renderRecordsTable(records.filter((r) => r.status === 'EXTENDED')),
          },
          {
            key: 'letters',
            label: 'Confirmation Letters',
            badge: letters.length,
            render: () => (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
                {letters.length === 0 ? (
                  <div className="p-6 text-xs text-slate-500">No probation letters generated yet.</div>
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
          {
            key: 'history',
            label: 'Probation History',
            render: () =>
              renderRecordsTable(
                records.filter((r) => r.status === 'CONFIRMED' || r.status === 'NOT_CONFIRMED'),
              ),
          },
          {
            key: 'settings',
            label: 'Settings',
            render: () => (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-3">
                  {policies.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">{p.name}</div>
                        <div className="text-slate-500">
                          Duration: {p.durationMonths} months · Milestones: Day{' '}
                          {p.reviewScheduleDays.join(', ')} · Max extensions: {p.maxExtensions}
                        </div>
                      </div>
                      {p.isDefault && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-semibold">
                          Default
                        </span>
                      )}
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 h-fit text-xs">
                  <h4 className="font-semibold text-slate-900 dark:text-white">Add Probation Policy</h4>
                  <input
                    type="text"
                    placeholder="Policy name"
                    value={policyName}
                    onChange={(e) => setPolicyName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  />
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={policyMonths}
                    onChange={(e) => setPolicyMonths(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  />
                  <button
                    type="button"
                    disabled={!policyName.trim() || createPolicyMutation.isPending}
                    onClick={() => createPolicyMutation.mutate()}
                    className="w-full py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
                  >
                    Create Policy
                  </button>
                </div>
              </div>
            ),
          },
        ]}
      />

      {showStartModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold">Start Probation</h3>
              <button type="button" onClick={() => setShowStartModal(false)}>Close</button>
            </div>
            <select
              value={startEmployeeId}
              onChange={(e) => setStartEmployeeId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            >
              <option value="">Select employee...</option>
              {usersList.map((u) => (
                <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={24}
              value={startMonths}
              onChange={(e) => setStartMonths(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            />
            <button
              type="button"
              disabled={!startEmployeeId || startMutation.isPending}
              onClick={() => startMutation.mutate()}
              className="w-full py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
            >
              Start Probation
            </button>
          </div>
        </div>
      )}

      {selectedReview && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold">Manager Assessment · {selectedReview.milestoneLabel}</h3>
              <button type="button" onClick={() => setSelectedReview(null)}>Close</button>
            </div>
            <textarea
              rows={3}
              placeholder="Performance summary..."
              value={assessSummary}
              onChange={(e) => setAssessSummary(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                min={1}
                max={5}
                value={assessRating}
                onChange={(e) => setAssessRating(Number(e.target.value))}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              />
              <select
                value={assessRec}
                onChange={(e) => setAssessRec(e.target.value as 'CONFIRM' | 'EXTEND' | 'NOT_CONFIRM')}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              >
                <option value="CONFIRM">Confirm</option>
                <option value="EXTEND">Extend</option>
                <option value="NOT_CONFIRM">Not Confirm</option>
              </select>
            </div>
            <button
              type="button"
              disabled={!assessSummary.trim() || managerAssessMutation.isPending}
              onClick={() => managerAssessMutation.mutate()}
              className="w-full py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
            >
              Submit Assessment
            </button>
          </div>
        </div>
      )}
    </AppPageShell>
  );
};
