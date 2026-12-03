import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, X } from 'lucide-react';
import {
  createInterviewer,
  getInterviewers,
  type RecruitmentLookups,
} from '../../lib/recruitment-api';

interface Props {
  lookups?: RecruitmentLookups;
  canManage: boolean;
}

export const RecruitmentInterviewersTab: React.FC<Props> = ({ lookups, canManage }) => {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    isExternal: false,
    userId: '',
    externalName: '',
    externalEmail: '',
    designationTitle: '',
    expertise: '',
    weeklyCapacity: 5,
  });

  const { data: interviewers = [], isLoading } = useQuery({
    queryKey: ['recruitment-interviewers'],
    queryFn: async () => (await getInterviewers()).data.interviewers,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createInterviewer({
        isExternal: form.isExternal,
        userId: form.isExternal ? null : form.userId || null,
        externalName: form.isExternal ? form.externalName.trim() : null,
        externalEmail: form.isExternal ? form.externalEmail.trim() : null,
        designationTitle: form.designationTitle.trim() || null,
        expertise: form.expertise
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        weeklyCapacity: Number(form.weeklyCapacity),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruitment-interviewers'] });
      queryClient.invalidateQueries({ queryKey: ['recruitment-interviewers-select'] });
      setModalOpen(false);
      setErrorMsg(null);
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to add interviewer';
      setErrorMsg(msg);
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage internal and external interviewers, expertise areas, and weekly interview capacity.
        </p>
        {canManage && (
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setForm({
                isExternal: false,
                userId: lookups?.managers[0]?.id ?? '',
                externalName: '',
                externalEmail: '',
                designationTitle: '',
                expertise: '',
                weeklyCapacity: 5,
              });
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            Add Interviewer
          </button>
        )}
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-950/40 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3 text-left">Interviewer</th>
              <th className="px-4 py-3 text-left">Type</th>
              <th className="px-4 py-3 text-left">Expertise</th>
              <th className="px-4 py-3 text-right">Weekly Capacity</th>
              <th className="px-4 py-3 text-right">Assigned</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {isLoading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Loading interviewers...
                </td>
              </tr>
            ) : interviewers.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  No interviewers configured yet.
                </td>
              </tr>
            ) : (
              interviewers.map((iv) => (
                <tr key={iv.id}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900 dark:text-white">
                      {iv.user?.name ?? iv.externalName}
                    </div>
                    <div className="text-xs text-slate-500">
                      {iv.user?.email ?? iv.externalEmail}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        iv.isExternal
                          ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                          : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                      }`}
                    >
                      {iv.isExternal ? 'External Consultant' : 'Internal'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {iv.expertise.map((e) => (
                        <span
                          key={e}
                          className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          {e}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">{iv.weeklyCapacity} / wk</td>
                  <td className="px-4 py-3 text-right font-medium">
                    {iv._count?.assignments ?? 0}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                Add Interviewer Profile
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
              <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={form.isExternal}
                  onChange={(e) => setForm({ ...form, isExternal: e.target.checked })}
                />
                External Interviewer (uses magic-link assessment access)
              </label>

              {!form.isExternal ? (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Employee *
                  </label>
                  <select
                    value={form.userId}
                    onChange={(e) => setForm({ ...form, userId: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="">Select employee</option>
                    {lookups?.managers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.email})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      External Name *
                    </label>
                    <input
                      type="text"
                      value={form.externalName}
                      onChange={(e) => setForm({ ...form, externalName: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      External Email *
                    </label>
                    <input
                      type="email"
                      value={form.externalEmail}
                      onChange={(e) => setForm({ ...form, externalEmail: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Expertise (comma-separated)
                </label>
                <input
                  type="text"
                  value={form.expertise}
                  onChange={(e) => setForm({ ...form, expertise: e.target.value })}
                  placeholder="Backend, System Design, HR"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Weekly Interview Capacity
                </label>
                <input
                  type="number"
                  min={1}
                  max={40}
                  value={form.weeklyCapacity}
                  onChange={(e) =>
                    setForm({ ...form, weeklyCapacity: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={createMutation.isPending}
                onClick={() => createMutation.mutate()}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {createMutation.isPending ? 'Saving...' : 'Save Interviewer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
