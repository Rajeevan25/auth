import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, UserPlus } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { TabbedPage } from '../components/common/TabbedPage';
import { apiClient as api } from '../lib/api';

const BENEFIT_CATEGORIES = [
  'MEDICAL_INSURANCE',
  'LIFE_INSURANCE',
  'ACCIDENT_INSURANCE',
  'DEPENDANT_COVERAGE',
  'WELLNESS',
  'TRANSPORT',
  'MEAL',
  'COMMUNICATION',
  'EDUCATION',
  'FLEXIBLE',
  'RETIREMENT',
  'OTHER',
];

export const BenefitsAdminPage: React.FC = () => {
  const qc = useQueryClient();
  const [planCode, setPlanCode] = useState('');
  const [planName, setPlanName] = useState('');
  const [planCat, setPlanCat] = useState('MEDICAL_INSURANCE');
  const [empContrib, setEmpContrib] = useState('0');
  const [erContrib, setErContrib] = useState('5000');

  const [enrolEmpId, setEnrolEmpId] = useState('');
  const [enrolPlanId, setEnrolPlanId] = useState('');

  const { data: overview } = useQuery<{ plans: number; activeEnrolments: number; openClaims: number }>({
    queryKey: ['benefits-overview'],
    queryFn: () => api.get('/benefits/overview').then((r) => r.data.data),
  });

  const { data: plans = [] } = useQuery<
    Array<{
      id: string;
      code: string;
      name: string;
      category: string;
      employerContribution: string;
      employeeContribution: string;
      coverageLimit: string | null;
      provider?: { name: string } | null;
    }>
  >({
    queryKey: ['benefit-plans'],
    queryFn: () => api.get('/benefits/plans').then((r) => r.data.data ?? []),
  });

  const { data: enrolments = [] } = useQuery<
    Array<{
      id: string;
      status: string;
      effectiveFrom: string;
      plan: { name: string };
      employee?: { name: string } | null;
      dependants: Array<{ id: string; fullName: string; relationship: string }>;
    }>
  >({
    queryKey: ['benefit-enrolments'],
    queryFn: () => api.get('/benefits/enrolments').then((r) => r.data.data ?? []),
  });

  const { data: claims = [] } = useQuery<
    Array<{
      id: string;
      claimNumber: string;
      claimDate: string;
      amount: string;
      medicalDetails: string | null;
      status: string;
      enrolment: { plan: { name: string } };
    }>
  >({
    queryKey: ['benefit-claims'],
    queryFn: () => api.get('/benefits/claims').then((r) => r.data.data ?? []),
  });

  const { data: usersList = [] } = useQuery<Array<{ id: string; name: string }>>({
    queryKey: ['users-lookup'],
    queryFn: () =>
      api.get('/users?limit=100').then((r) => {
        const list = r.data?.users ?? r.data?.data?.users ?? r.data?.data;
        return Array.isArray(list) ? list : [];
      }),
  });

  const createPlanMutation = useMutation({
    mutationFn: () =>
      api.post('/benefits/plans', {
        code: planCode,
        name: planName,
        category: planCat,
        employerContribution: Number(erContrib) || 0,
        employeeContribution: Number(empContrib) || 0,
      }),
    onSuccess: () => {
      setPlanCode('');
      setPlanName('');
      qc.invalidateQueries({ queryKey: ['benefit-plans'] });
      qc.invalidateQueries({ queryKey: ['benefits-overview'] });
    },
  });

  const enrolMutation = useMutation({
    mutationFn: () => api.post('/benefits/enrol', { employeeId: enrolEmpId, planId: enrolPlanId }),
    onSuccess: () => {
      setEnrolEmpId('');
      setEnrolPlanId('');
      qc.invalidateQueries({ queryKey: ['benefit-enrolments'] });
      qc.invalidateQueries({ queryKey: ['benefits-overview'] });
    },
  });

  const allDependants = enrolments.flatMap((e) =>
    e.dependants.map((d) => ({ ...d, employeeName: e.employee?.name ?? 'Employee', planName: e.plan.name })),
  );

  return (
    <AppPageShell>
      <TabbedPage
        title="Benefits Administration"
        subtitle="Non-salary welfare schemes, employee enrolments, dependants, and privacy-restricted medical claims."
        tabs={[
          {
            key: 'overview',
            label: 'Benefits Overview',
            render: () => (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { label: 'Active Plans', value: overview?.plans ?? 0 },
                  { label: 'Active Enrolments', value: overview?.activeEnrolments ?? 0 },
                  { label: 'Open Claims', value: overview?.openClaims ?? 0 },
                ].map((c) => (
                  <div key={c.label} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                    <div className="text-xs text-slate-500">{c.label}</div>
                    <div className="text-2xl font-bold mt-2">{c.value}</div>
                  </div>
                ))}
              </div>
            ),
          },
          {
            key: 'plans',
            label: 'Benefit Plans',
            badge: plans.length,
            render: () => (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 h-fit">
                  {plans.map((p) => (
                    <div key={p.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs space-y-1">
                      <div className="font-bold text-sm">{p.name}</div>
                      <div className="text-slate-500">{p.category.replace(/_/g, ' ')} · Code: {p.code}</div>
                      <div className="text-slate-500">
                        Employer: {p.employerContribution} · Employee: {p.employeeContribution}
                      </div>
                      {p.coverageLimit && <div className="text-slate-500">Limit: {p.coverageLimit}</div>}
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 h-fit text-xs">
                  <h4 className="font-bold flex items-center gap-1.5"><Plus className="w-4 h-4" /> New Benefit Plan</h4>
                  <input type="text" placeholder="Code (e.g. TRANS_ALLOW)" value={planCode} onChange={(e) => setPlanCode(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2" />
                  <input type="text" placeholder="Plan Name" value={planName} onChange={(e) => setPlanName(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2" />
                  <select value={planCat} onChange={(e) => setPlanCat(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2">
                    {BENEFIT_CATEGORIES.map((c) => <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>)}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <input type="number" placeholder="Employer Share" value={erContrib} onChange={(e) => setErContrib(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2" />
                    <input type="number" placeholder="Employee Share" value={empContrib} onChange={(e) => setEmpContrib(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2" />
                  </div>
                  <button type="button" disabled={!planCode.trim() || !planName.trim()} onClick={() => createPlanMutation.mutate()} className="w-full py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50">Create Plan</button>
                </div>
              </div>
            ),
          },
          {
            key: 'enrolments',
            label: 'Employee Enrolment',
            badge: enrolments.length,
            render: () => (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 text-xs h-fit">
                  {enrolments.length === 0 ? (
                    <div className="p-6 text-slate-500">No enrolments yet.</div>
                  ) : (
                    enrolments.map((e) => (
                      <div key={e.id} className="p-4 flex justify-between">
                        <div>
                          <div className="font-semibold">{e.employee?.name ?? 'Employee'} · {e.plan.name}</div>
                          <div className="text-slate-500">Effective {e.effectiveFrom.slice(0, 10)} · {e.dependants.length} dependant(s)</div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 h-fit">{e.status}</span>
                      </div>
                    ))
                  )}
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 h-fit text-xs">
                  <h4 className="font-bold flex items-center gap-1.5"><UserPlus className="w-4 h-4" /> Enrol Employee</h4>
                  <select value={enrolEmpId} onChange={(e) => setEnrolEmpId(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2">
                    <option value="">Select employee...</option>
                    {usersList.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                  </select>
                  <select value={enrolPlanId} onChange={(e) => setEnrolPlanId(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2">
                    <option value="">Select plan...</option>
                    {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                  <button type="button" disabled={!enrolEmpId || !enrolPlanId} onClick={() => enrolMutation.mutate()} className="w-full py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50">Enrol Employee</button>
                </div>
              </div>
            ),
          },
          {
            key: 'dependants',
            label: 'Dependants',
            badge: allDependants.length,
            render: () => (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {allDependants.length === 0 ? (
                  <div className="p-6 text-slate-500">No dependants registered yet.</div>
                ) : (
                  allDependants.map((d) => (
                    <div key={d.id} className="p-4 flex justify-between">
                      <span><strong>{d.fullName}</strong> ({d.relationship})</span>
                      <span className="text-slate-500">{d.employeeName} · {d.planName}</span>
                    </div>
                  ))
                )}
              </div>
            ),
          },
          {
            key: 'claims',
            label: 'Claims & Reimbursements',
            badge: claims.length,
            render: () => (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {claims.length === 0 ? (
                  <div className="p-6 text-slate-500">No benefit claims submitted yet.</div>
                ) : (
                  claims.map((c) => (
                    <div key={c.id} className="p-4 flex justify-between">
                      <div>
                        <div className="font-semibold">{c.claimNumber} · {c.enrolment.plan.name} ({c.amount})</div>
                        <div className="text-slate-500">{c.medicalDetails ?? '—'}</div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 h-fit">{c.status}</span>
                    </div>
                  ))
                )}
              </div>
            ),
          },
        ]}
      />
    </AppPageShell>
  );
};
