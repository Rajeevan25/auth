import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Link2, UserCheck, UserPlus } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import {
  assignOnboardingBuddy,
  completeOnboardingTask,
  getOnboardingCase,
  issuePreboardingLink,
  linkOnboardingEmployee,
  OnboardingCaseItem,
} from '../lib/onboarding-api';
import {
  createUser,
  getAssignableRoles,
  getDepartments,
  getDesignations,
  getUsers,
  isLeadershipRole,
} from '../lib/hrm-api';
import { listBranches } from '../lib/admin-console-api';
import { getHrShiftsAndUsers } from '../lib/attendance-api';
import { UserRole } from '../types';

const extractApiError = (error: unknown, fallback: string): string => {
  const data = (
    error as {
      response?: {
        data?: {
          message?: string;
          details?: Array<{ field?: string; message?: string }>;
        };
      };
    }
  )?.response?.data;
  const detailText = data?.details
    ?.map((d) => (d.field ? `${d.field}: ${d.message}` : d.message))
    .filter(Boolean)
    .join(', ');
  return detailText || data?.message || fallback;
};

export const OnboardingCaseDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [issuedPortalUrl, setIssuedPortalUrl] = useState('');
  const [activationBanner, setActivationBanner] = useState('');
  const [activateMode, setActivateMode] = useState<'create' | 'link'>('create');
  const [workEmail, setWorkEmail] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [empRole, setEmpRole] = useState<UserRole>('EMPLOYEE');
  const [departmentId, setDepartmentId] = useState('');
  const [designationId, setDesignationId] = useState('');
  const [managerId, setManagerId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [shiftConfigId, setShiftConfigId] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');

  const { data: caseItem, isLoading, isError } = useQuery<OnboardingCaseItem>({
    queryKey: ['onboarding-case', id],
    queryFn: () => getOnboardingCase(id!).then((r) => r.data.data),
    enabled: !!id,
  });

  const { data: usersList = [] } = useQuery<Array<{ id: string; name: string; role?: UserRole }>>({
    queryKey: ['users-lookup'],
    queryFn: () => getUsers({ isActive: true, limit: 100 }).then((r) => r.data.users ?? []),
  });

  const managerOptions = usersList.filter((u) => isLeadershipRole(u.role));

  const { data: assignableRoles = [] } = useQuery({
    queryKey: ['assignable-roles'],
    queryFn: () => getAssignableRoles().then((r) => r.data.roles),
    enabled: !!caseItem && !caseItem.employeeId,
  });

  const { data: departmentsList = [] } = useQuery({
    queryKey: ['departments-lookup'],
    queryFn: () => getDepartments({ isActive: true, limit: 100 }).then((r) => r.data.departments),
    enabled: !!caseItem && !caseItem.employeeId,
  });

  const { data: designationsList = [] } = useQuery({
    queryKey: ['designations-lookup'],
    queryFn: () => getDesignations({ isActive: true, limit: 100 }).then((r) => r.data.designations),
    enabled: !!caseItem && !caseItem.employeeId,
  });

  const { data: branchesList = [] } = useQuery({
    queryKey: ['branches-lookup'],
    queryFn: () => listBranches().then((r) => (r.data.branches ?? []).filter((b) => b.isActive)),
    enabled: !!caseItem && !caseItem.employeeId,
  });

  const { data: shiftsList = [] } = useQuery({
    queryKey: ['shifts-lookup'],
    queryFn: () => getHrShiftsAndUsers().then((r) => r.data.shifts ?? []),
    enabled: !!caseItem && !caseItem.employeeId,
  });

  const linkMutation = useMutation({
    mutationFn: () => issuePreboardingLink(id!),
    onSuccess: (res) => setIssuedPortalUrl(res.data.data.portalUrl),
  });

  const completeTaskMutation = useMutation({
    mutationFn: (taskId: string) => completeOnboardingTask(taskId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['onboarding-case', id] });
      qc.invalidateQueries({ queryKey: ['onboarding-cases'] });
      qc.invalidateQueries({ queryKey: ['onboarding-overview'] });
    },
  });

  const buddyMutation = useMutation({
    mutationFn: (buddyId: string) => assignOnboardingBuddy(id!, buddyId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['onboarding-case', id] });
      qc.invalidateQueries({ queryKey: ['onboarding-cases'] });
    },
  });

  const activateMutation = useMutation({
    mutationFn: async () => {
      if (!caseItem) throw new Error('Onboarding case not loaded');
      if (activateMode === 'create') {
        const userRes = await createUser({
          name: caseItem.candidateName,
          email: workEmail.trim(),
          role: empRole,
          departmentId: departmentId || null,
          designationId: designationId || null,
          managerId: managerId || null,
          branchId: branchId || null,
          shiftConfigId: shiftConfigId || null,
          profile: {
            personalEmail: caseItem.candidateEmail,
            joiningDate: caseItem.joiningDate.slice(0, 10),
            ...(employeeCode.trim() ? { employeeCode: employeeCode.trim() } : {}),
          },
        });
        await linkOnboardingEmployee(caseItem.id, userRes.data.user.id);
        return userRes.data.inviteSent
          ? `Employee ${userRes.data.user.name} created, invite sent to ${userRes.data.sentTo}, and onboarding case activated.`
          : `Employee ${userRes.data.user.name} created and onboarding case activated.`;
      }
      await linkOnboardingEmployee(caseItem.id, selectedUserId);
      return `Onboarding case ${caseItem.caseNumber} linked and activated.`;
    },
    onSuccess: (msg) => {
      setActivationBanner(msg);
      qc.invalidateQueries({ queryKey: ['onboarding-case', id] });
      qc.invalidateQueries({ queryKey: ['onboarding-cases'] });
      qc.invalidateQueries({ queryKey: ['onboarding-overview'] });
      qc.invalidateQueries({ queryKey: ['users-lookup'] });
    },
  });

  if (isLoading) {
    return (
      <AppPageShell>
        <div className="p-6 text-xs text-slate-500">Loading onboarding case...</div>
      </AppPageShell>
    );
  }

  if (isError || !caseItem) {
    return (
      <AppPageShell>
        <div className="p-6 space-y-3 text-xs">
          <div className="text-rose-600">Onboarding case not found.</div>
          <button
            type="button"
            onClick={() => navigate('/hr/lifecycle/onboarding')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Onboarding
          </button>
        </div>
      </AppPageShell>
    );
  }

  const p = caseItem.preboardingProfile;
  const hasProfileSubmitted = Boolean(
    p?.phone || p?.address || p?.emergencyContactName || p?.bankName || p?.accountNumberMasked,
  );
  const linkedUser = caseItem.employeeId
    ? usersList.find((u) => u.id === caseItem.employeeId)
    : undefined;

  return (
    <AppPageShell>
      <div className="space-y-5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => navigate('/hr/lifecycle/onboarding')}
              className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Onboarding Management
            </button>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold">{caseItem.candidateName}</h1>
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                {caseItem.caseNumber}
              </span>
              <span className="px-2 py-0.5 rounded bg-brand-50 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300 font-semibold">
                {caseItem.status}
              </span>
            </div>
            <p className="text-slate-500">
              {caseItem.candidateEmail} · Joining {caseItem.joiningDate.slice(0, 10)}
            </p>
          </div>

          {!caseItem.employeeId && (
            <button
              type="button"
              onClick={() => linkMutation.mutate()}
              disabled={linkMutation.isPending}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-semibold"
            >
              <Link2 className="w-3.5 h-3.5" /> Send Portal Link
            </button>
          )}
        </div>

        {issuedPortalUrl && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 p-3 flex items-center justify-between">
            <span>
              <strong>Pre-boarding Portal Link Issued:</strong>{' '}
              <a href={issuedPortalUrl} target="_blank" rel="noreferrer" className="underline">
                {issuedPortalUrl}
              </a>
            </span>
            <button type="button" onClick={() => setIssuedPortalUrl('')} className="text-slate-500">
              Dismiss
            </button>
          </div>
        )}

        {activationBanner && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 p-3 flex items-center justify-between">
            <span>
              <strong>Activated:</strong> {activationBanner}
            </span>
            <button type="button" onClick={() => setActivationBanner('')} className="text-slate-500">
              Dismiss
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-5">
            {/* Pre-boarding Submission */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">Pre-boarding Form Submission</h2>
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                    hasProfileSubmitted
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {hasProfileSubmitted ? 'Submitted' : 'Pending Candidate Input'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
                  <div className="font-semibold text-slate-700 dark:text-slate-200">Personal Details</div>
                  <div><span className="text-slate-500">Phone:</span> {p?.phone || '—'}</div>
                  <div>
                    <span className="text-slate-500">DOB:</span>{' '}
                    {p?.dateOfBirth ? p.dateOfBirth.slice(0, 10) : '—'}
                  </div>
                  <div><span className="text-slate-500">Gender:</span> {p?.gender || '—'}</div>
                  <div><span className="text-slate-500">Marital Status:</span> {p?.maritalStatus || '—'}</div>
                  <div><span className="text-slate-500">Street:</span> {p?.address || '—'}</div>
                  <div><span className="text-slate-500">City:</span> {p?.city || '—'}</div>
                  <div><span className="text-slate-500">State:</span> {p?.state || '—'}</div>
                  <div><span className="text-slate-500">Postal Code:</span> {p?.postalCode || '—'}</div>
                  <div><span className="text-slate-500">Country:</span> {p?.country || '—'}</div>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
                  <div className="font-semibold text-slate-700 dark:text-slate-200">Emergency Contact</div>
                  <div><span className="text-slate-500">Name:</span> {p?.emergencyContactName || '—'}</div>
                  <div><span className="text-slate-500">Relation:</span> {p?.emergencyContactRelation || '—'}</div>
                  <div><span className="text-slate-500">Phone:</span> {p?.emergencyContactPhone || '—'}</div>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
                  <div className="font-semibold text-slate-700 dark:text-slate-200">Bank Details</div>
                  <div><span className="text-slate-500">Bank:</span> {p?.bankName || '—'}</div>
                  <div><span className="text-slate-500">Branch:</span> {p?.bankBranch || '—'}</div>
                  <div><span className="text-slate-500">Account Holder:</span> {p?.accountHolderName || '—'}</div>
                  <div><span className="text-slate-500">Account #:</span> {p?.accountNumberMasked || '—'}</div>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
                  <div className="font-semibold text-slate-700 dark:text-slate-200">
                    Policy Acknowledgements ({caseItem.policyAcks.length})
                  </div>
                  {caseItem.policyAcks.length === 0 ? (
                    <div className="text-slate-500">No policies acknowledged yet.</div>
                  ) : (
                    <ul className="space-y-1">
                      {caseItem.policyAcks.map((ack) => (
                        <li key={ack.id} className="flex justify-between">
                          <span>{ack.policyTitle}</span>
                          <span className="text-slate-500">{ack.acknowledgedAt.slice(0, 10)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>

            {/* Tasks */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 font-bold text-sm">
                Onboarding Tasks ({caseItem.tasks.filter((t) => t.status === 'COMPLETED').length}/
                {caseItem.tasks.length})
              </div>
              <table className="w-full text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[11px]">
                  <tr>
                    <th className="px-4 py-2.5">Task</th>
                    <th className="px-4 py-2.5">Phase</th>
                    <th className="px-4 py-2.5">Owner</th>
                    <th className="px-4 py-2.5">Due</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {caseItem.tasks.map((t) => (
                    <tr key={t.id}>
                      <td className="px-4 py-2.5">{t.title}</td>
                      <td className="px-4 py-2.5">{t.phase}</td>
                      <td className="px-4 py-2.5">{t.ownerRole}</td>
                      <td className="px-4 py-2.5">{t.dueDate.slice(0, 10)}</td>
                      <td className="px-4 py-2.5">{t.status}</td>
                      <td className="px-4 py-2.5 text-right">
                        {t.status !== 'COMPLETED' && (
                          <button
                            type="button"
                            onClick={() => completeTaskMutation.mutate(t.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold"
                          >
                            <CheckCircle2 className="w-3 h-3" /> Complete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-5">
            {/* Buddy Assignment */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center gap-2 font-bold text-sm">
                <UserPlus className="w-4 h-4 text-slate-400" /> Buddy Assignment
              </div>
              <select
                value={caseItem.buddyId ?? ''}
                onChange={(e) => {
                  if (e.target.value) buddyMutation.mutate(e.target.value);
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              >
                <option value="">Select buddy...</option>
                {usersList.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Activate Employee (inline on page, no dialog) */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center gap-2 font-bold text-sm">
                <UserCheck className="w-4 h-4 text-emerald-600" /> Employee Activation
              </div>

              {caseItem.employeeId ? (
                <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 p-3 space-y-1">
                  <div className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-4 h-4" /> Activated &amp; Linked
                  </div>
                  <div className="text-slate-600 dark:text-slate-300">
                    Employee: <strong>{linkedUser?.name ?? caseItem.employeeId}</strong>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    activateMutation.mutate();
                  }}
                  className="space-y-3"
                >
                  <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActivateMode('create');
                        activateMutation.reset();
                      }}
                      className={`py-1.5 rounded-md font-semibold ${
                        activateMode === 'create'
                          ? 'bg-white dark:bg-slate-900 shadow-sm'
                          : 'text-slate-500'
                      }`}
                    >
                      Create &amp; Invite
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActivateMode('link');
                        activateMutation.reset();
                      }}
                      className={`py-1.5 rounded-md font-semibold ${
                        activateMode === 'link'
                          ? 'bg-white dark:bg-slate-900 shadow-sm'
                          : 'text-slate-500'
                      }`}
                    >
                      Link Existing
                    </button>
                  </div>

                  {activateMutation.isError && (
                    <div className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-900/60 dark:bg-rose-950/40 px-3 py-2 text-rose-700 dark:text-rose-300">
                      {extractApiError(activateMutation.error, 'Failed to activate employee')}
                    </div>
                  )}

                  {activateMode === 'create' ? (
                    <>
                      <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 px-3 py-2 text-[11px] text-slate-600 dark:text-slate-300">
                        Invite will be sent to <strong>{caseItem.candidateEmail}</strong> and
                        pre-boarding details will sync automatically.
                      </div>
                      <input
                        type="email"
                        required
                        placeholder="Work email (e.g. name@company.com)"
                        value={workEmail}
                        onChange={(e) => setWorkEmail(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                      />
                      <input
                        type="text"
                        placeholder="Employee code (auto-generated if blank)"
                        value={employeeCode}
                        onChange={(e) => setEmployeeCode(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                      />
                      <select
                        value={empRole}
                        onChange={(e) => setEmpRole(e.target.value as UserRole)}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                      >
                        {assignableRoles.length > 0 ? (
                          assignableRoles.map((r) => (
                            <option key={r.code} value={r.code}>
                              {r.label}
                            </option>
                          ))
                        ) : (
                          <option value="EMPLOYEE">Employee</option>
                        )}
                      </select>
                      <select
                        value={departmentId}
                        onChange={(e) => setDepartmentId(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                      >
                        <option value="">Department (optional)</option>
                        {departmentsList.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={designationId}
                        onChange={(e) => setDesignationId(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                      >
                        <option value="">Designation (optional)</option>
                        {designationsList.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={managerId}
                        onChange={(e) => setManagerId(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                      >
                        <option value="">Reporting Manager (optional)</option>
                        {managerOptions.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name} {u.role ? `(${u.role.replace(/_/g, ' ')})` : ''}
                          </option>
                        ))}
                      </select>
                      <select
                        value={branchId}
                        onChange={(e) => setBranchId(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                      >
                        <option value="">Work Location / Branch (optional)</option>
                        {branchesList.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} {b.city ? `(${b.city})` : ''}
                          </option>
                        ))}
                      </select>
                      <select
                        value={shiftConfigId}
                        onChange={(e) => setShiftConfigId(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                      >
                        <option value="">Shift (default if blank)</option>
                        {shiftsList.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.startTime}–{s.endTime})
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        disabled={!workEmail.trim() || activateMutation.isPending}
                        className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50"
                      >
                        {activateMutation.isPending
                          ? 'Creating & Activating...'
                          : 'Create Employee, Send Invite & Activate'}
                      </button>
                    </>
                  ) : (
                    <>
                      <select
                        required
                        value={selectedUserId}
                        onChange={(e) => setSelectedUserId(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                      >
                        <option value="">Select existing employee...</option>
                        {usersList.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        disabled={!selectedUserId || activateMutation.isPending}
                        className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50"
                      >
                        {activateMutation.isPending ? 'Linking...' : 'Link Employee & Activate Case'}
                      </button>
                    </>
                  )}
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppPageShell>
  );
};
