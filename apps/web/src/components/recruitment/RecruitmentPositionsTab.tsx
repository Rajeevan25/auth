import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, X } from 'lucide-react';
import {
  createPosition,
  getPositions,
  updatePosition,
  type EmploymentType,
  type PositionItem,
  type PositionStatus,
  type RecruitmentLookups,
} from '../../lib/recruitment-api';

interface Props {
  lookups?: RecruitmentLookups;
  canManage: boolean;
}

export const RecruitmentPositionsTab: React.FC<Props> = ({ lookups, canManage }) => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PositionItem | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    code: '',
    title: '',
    departmentId: '',
    designationId: '',
    jobGrade: '',
    reportingManagerId: '',
    employmentType: 'FULL_TIME' as EmploymentType,
    workLocation: '',
    approvedHeadcount: 1,
    minSalary: '',
    maxSalary: '',
    currency: 'LKR',
    requiredSkills: '',
    requiredQualifications: '',
    minExperienceYears: 0,
    status: 'ACTIVE' as PositionStatus,
  });

  const { data: positions = [], isLoading } = useQuery({
    queryKey: ['recruitment-positions', search, departmentFilter],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (search.trim()) params.search = search.trim();
      if (departmentFilter) params.departmentId = departmentFilter;
      const res = await getPositions(params);
      return res.data.positions;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        code: form.code.trim() || undefined,
        title: form.title.trim(),
        departmentId: form.departmentId,
        designationId: form.designationId || null,
        jobGrade: form.jobGrade.trim() || null,
        reportingManagerId: form.reportingManagerId || null,
        employmentType: form.employmentType,
        workLocation: form.workLocation.trim() || null,
        approvedHeadcount: Number(form.approvedHeadcount),
        minSalary: form.minSalary ? Number(form.minSalary) : null,
        maxSalary: form.maxSalary ? Number(form.maxSalary) : null,
        currency: form.currency || 'LKR',
        requiredSkills: form.requiredSkills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        requiredQualifications: form.requiredQualifications.trim() || null,
        minExperienceYears: Number(form.minExperienceYears) || 0,
        status: form.status,
      };
      if (editing) {
        return updatePosition(editing.id, payload);
      }
      return createPosition(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruitment-positions'] });
      queryClient.invalidateQueries({ queryKey: ['recruitment-overview'] });
      setModalOpen(false);
      setEditing(null);
      setErrorMsg(null);
    },
    onError: (err: unknown) => {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to save position';
      setErrorMsg(message);
    },
  });

  const openCreate = () => {
    setEditing(null);
    setErrorMsg(null);
    setForm({
      code: '',
      title: '',
      departmentId: lookups?.departments[0]?.id ?? '',
      designationId: '',
      jobGrade: '',
      reportingManagerId: '',
      employmentType: 'FULL_TIME',
      workLocation: '',
      approvedHeadcount: 1,
      minSalary: '',
      maxSalary: '',
      currency: 'LKR',
      requiredSkills: '',
      requiredQualifications: '',
      minExperienceYears: 0,
      status: 'ACTIVE',
    });
    setModalOpen(true);
  };

  const openEdit = (pos: PositionItem) => {
    setEditing(pos);
    setErrorMsg(null);
    setForm({
      code: pos.code,
      title: pos.title,
      departmentId: pos.departmentId,
      designationId: pos.designationId ?? '',
      jobGrade: pos.jobGrade ?? '',
      reportingManagerId: pos.reportingManagerId ?? '',
      employmentType: pos.employmentType,
      workLocation: pos.workLocation ?? '',
      approvedHeadcount: pos.approvedHeadcount,
      minSalary: pos.minSalary ?? '',
      maxSalary: pos.maxSalary ?? '',
      currency: pos.currency,
      requiredSkills: pos.requiredSkills.join(', '),
      requiredQualifications: pos.requiredQualifications ?? '',
      minExperienceYears: pos.minExperienceYears,
      status: pos.status,
    });
    setModalOpen(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search positions..."
              className="rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <option value="">All Departments</option>
            {lookups?.departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            New Position
          </button>
        )}
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-950/40 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3 text-left">Position</th>
              <th className="px-4 py-3 text-left">Department</th>
              <th className="px-4 py-3 text-left">Type / Location</th>
              <th className="px-4 py-3 text-right">Approved</th>
              <th className="px-4 py-3 text-right">Filled</th>
              <th className="px-4 py-3 text-right">Available</th>
              <th className="px-4 py-3 text-left">Status</th>
              {canManage && <th className="px-4 py-3 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {isLoading ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                  Loading positions...
                </td>
              </tr>
            ) : positions.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                  No positions defined yet. Create an approved org position to start hiring.
                </td>
              </tr>
            ) : (
              positions.map((pos) => (
                <tr key={pos.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900 dark:text-white">
                      {pos.title}
                    </div>
                    <div className="font-mono text-xs text-slate-500">{pos.code}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                    {pos.department?.name ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                    <div>{pos.employmentType.replace('_', ' ')}</div>
                    <div>{pos.workLocation || 'Any location'}</div>
                  </td>
                  <td className="px-4 py-3 text-right font-medium">{pos.approvedHeadcount}</td>
                  <td className="px-4 py-3 text-right text-slate-600 dark:text-slate-300">
                    {pos.filledHeadcount}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                    {pos.availableHeadcount}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {pos.status}
                    </span>
                  </td>
                  {canManage && (
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(pos)}
                        className="text-xs font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
                      >
                        Edit
                      </button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                {editing ? 'Edit Position' : 'Create Organizational Position'}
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

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Position Title *
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  placeholder="e.g. Software Engineer"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Position Code (auto if blank)
                </label>
                <input
                  type="text"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  placeholder="POS-0001"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Department *
                </label>
                <select
                  value={form.departmentId}
                  onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">Select department</option>
                  {lookups?.departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Designation
                </label>
                <select
                  value={form.designationId}
                  onChange={(e) => setForm({ ...form, designationId: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">None</option>
                  {lookups?.designations.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Approved Headcount *
                </label>
                <input
                  type="number"
                  min={1}
                  value={form.approvedHeadcount}
                  onChange={(e) =>
                    setForm({ ...form, approvedHeadcount: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Employment Type
                </label>
                <select
                  value={form.employmentType}
                  onChange={(e) =>
                    setForm({ ...form, employmentType: e.target.value as EmploymentType })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="FULL_TIME">Full-time</option>
                  <option value="PART_TIME">Part-time</option>
                  <option value="CONTRACT">Contract</option>
                  <option value="INTERN">Intern</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Min Salary ({form.currency})
                </label>
                <input
                  type="number"
                  value={form.minSalary}
                  onChange={(e) => setForm({ ...form, minSalary: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Max Salary ({form.currency})
                </label>
                <input
                  type="number"
                  value={form.maxSalary}
                  onChange={(e) => setForm({ ...form, maxSalary: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Required Skills (comma-separated)
                </label>
                <input
                  type="text"
                  value={form.requiredSkills}
                  onChange={(e) => setForm({ ...form, requiredSkills: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  placeholder="TypeScript, React, PostgreSQL"
                />
              </div>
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
                disabled={saveMutation.isPending || !form.title.trim() || !form.departmentId}
                onClick={() => saveMutation.mutate()}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {saveMutation.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Create Position'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
