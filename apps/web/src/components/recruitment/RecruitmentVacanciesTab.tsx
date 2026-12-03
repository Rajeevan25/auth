import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Globe, Lock, Plus, X } from 'lucide-react';
import {
  closeVacancy,
  createVacancy,
  getPositions,
  getRequisitions,
  getVacancies,
  publishVacancy,
  type PublicationChannel,
  type RecruitmentLookups,
  type WorkArrangement,
} from '../../lib/recruitment-api';

interface Props {
  lookups?: RecruitmentLookups;
  canManage: boolean;
}

const ALL_CHANNELS: Array<{ key: PublicationChannel; label: string }> = [
  { key: 'CAREER_PORTAL', label: 'Company Career Portal' },
  { key: 'INTERNAL_BOARD', label: 'Internal Job Board' },
  { key: 'LINKEDIN', label: 'LinkedIn' },
  { key: 'FACEBOOK', label: 'Facebook' },
  { key: 'JOB_SITE', label: 'Job Websites' },
  { key: 'AGENCY', label: 'Recruitment Agency' },
  { key: 'REFERRAL', label: 'Employee Referral' },
];

export const RecruitmentVacanciesTab: React.FC<Props> = ({ lookups, canManage }) => {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [publishTargetId, setPublishTargetId] = useState<string | null>(null);
  const [selectedChannels, setSelectedChannels] = useState<PublicationChannel[]>([
    'CAREER_PORTAL',
  ]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: '',
    positionId: '',
    requisitionId: '',
    openings: 1,
    workArrangement: 'HYBRID' as WorkArrangement,
    location: '',
    isSalaryConfidential: false,
    hiringManagerId: '',
    recruiterId: '',
    jdOverview: '',
    jdAboutCompany: '',
    jdResponsibilities: '',
    jdRequiredQualifications: '',
    jdTechnicalSkills: '',
    jdSoftSkills: '',
    jdPreferredQualifications: '',
    jdSalaryAndBenefits: '',
    jdApplicationInstructions: '',
  });

  const { data: vacancies = [], isLoading } = useQuery({
    queryKey: ['recruitment-vacancies'],
    queryFn: async () => (await getVacancies()).data.vacancies,
  });

  const { data: positions = [] } = useQuery({
    queryKey: ['recruitment-positions-select'],
    queryFn: async () => (await getPositions({ status: 'ACTIVE' })).data.positions,
  });

  const { data: approvedRequisitions = [] } = useQuery({
    queryKey: ['recruitment-requisitions-approved'],
    queryFn: async () => (await getRequisitions({ status: 'APPROVED' })).data.requisitions,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['recruitment-vacancies'] });
    queryClient.invalidateQueries({ queryKey: ['recruitment-overview'] });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      createVacancy({
        title: form.title.trim(),
        positionId: form.positionId,
        requisitionId: form.requisitionId || null,
        openings: Number(form.openings),
        workArrangement: form.workArrangement,
        location: form.location.trim() || null,
        isSalaryConfidential: form.isSalaryConfidential,
        hiringManagerId: form.hiringManagerId || null,
        recruiterId: form.recruiterId || null,
        jdOverview: form.jdOverview.trim() || null,
        jdAboutCompany: form.jdAboutCompany.trim() || null,
        jdResponsibilities: form.jdResponsibilities.trim() || null,
        jdRequiredQualifications: form.jdRequiredQualifications.trim() || null,
        jdTechnicalSkills: form.jdTechnicalSkills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        jdSoftSkills: form.jdSoftSkills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        jdPreferredQualifications: form.jdPreferredQualifications.trim() || null,
        jdSalaryAndBenefits: form.jdSalaryAndBenefits.trim() || null,
        jdApplicationInstructions: form.jdApplicationInstructions.trim() || null,
      }),
    onSuccess: () => {
      invalidate();
      setCreateOpen(false);
      setErrorMsg(null);
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to create vacancy';
      setErrorMsg(msg);
    },
  });

  const publishMutation = useMutation({
    mutationFn: () =>
      publishVacancy(
        publishTargetId!,
        selectedChannels.map((channel) => ({ channel })),
      ),
    onSuccess: () => {
      invalidate();
      setPublishTargetId(null);
    },
  });

  const closeMutation = useMutation({
    mutationFn: (id: string) => closeVacancy(id),
    onSuccess: invalidate,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Create structured job descriptions and publish vacancies across multiple channels.
        </p>
        {canManage && (
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setForm((f) => ({
                ...f,
                positionId: positions[0]?.id ?? '',
              }));
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            New Vacancy
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Loading vacancies...
        </div>
      ) : vacancies.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          No vacancies created yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {vacancies.map((vac) => (
            <div
              key={vac.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      {vac.vacancyCode}
                    </span>
                    <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                      {vac.title}
                    </h4>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      vac.status === 'PUBLISHED'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : vac.status === 'CLOSED'
                          ? 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                          : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                    }`}
                  >
                    {vac.status}
                  </span>
                </div>

                <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  {vac.department.name} · {vac.position.title} · {vac.openings} opening(s) ·{' '}
                  {vac.workArrangement}
                  {vac.requisition ? ` · Req: ${vac.requisition.requisitionNumber}` : ''}
                </div>

                {vac.channels.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {vac.channels.map((c) => (
                      <span
                        key={c.id}
                        className="rounded bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
                      >
                        {c.channel.replace('_', ' ')}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {canManage && (
                <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  {vac.status === 'PUBLISHED' && (
                    <a
                      href={`/careers/${vac.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-indigo-600 hover:bg-slate-50 dark:border-slate-700 dark:text-indigo-400"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Public Link
                    </a>
                  )}
                  {vac.status !== 'CLOSED' && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedChannels(
                          vac.channels.length > 0
                            ? vac.channels.map((c) => c.channel)
                            : ['CAREER_PORTAL'],
                        );
                        setPublishTargetId(vac.id);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                    >
                      <Globe className="h-3.5 w-3.5" />
                      {vac.status === 'PUBLISHED' ? 'Manage Channels' : 'Publish'}
                    </button>
                  )}
                  {vac.status === 'PUBLISHED' && (
                    <button
                      type="button"
                      onClick={() => closeMutation.mutate(vac.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Close
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                Create Job Vacancy & Job Description
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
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
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Vacancy Title *
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  placeholder="e.g. Associate Software Engineer"
                />
              </div>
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
                      {p.code} · {p.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Approved Requisition (optional)
                </label>
                <select
                  value={form.requisitionId}
                  onChange={(e) => setForm({ ...form, requisitionId: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">None</option>
                  {approvedRequisitions.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.requisitionNumber} · {r.position.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Openings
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
                  Work Arrangement
                </label>
                <select
                  value={form.workArrangement}
                  onChange={(e) =>
                    setForm({ ...form, workArrangement: e.target.value as WorkArrangement })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="OFFICE">Office</option>
                  <option value="HYBRID">Hybrid</option>
                  <option value="REMOTE">Remote</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Hiring Manager
                </label>
                <select
                  value={form.hiringManagerId}
                  onChange={(e) => setForm({ ...form, hiringManagerId: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">Default from position</option>
                  {lookups?.managers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Recruiter
                </label>
                <select
                  value={form.recruiterId}
                  onChange={(e) => setForm({ ...form, recruiterId: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">Assign to me</option>
                  {lookups?.recruiters.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Job Overview
                </label>
                <textarea
                  rows={2}
                  value={form.jdOverview}
                  onChange={(e) => setForm({ ...form, jdOverview: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Key Responsibilities
                </label>
                <textarea
                  rows={3}
                  value={form.jdResponsibilities}
                  onChange={(e) => setForm({ ...form, jdResponsibilities: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Technical Skills (comma-separated)
                </label>
                <input
                  type="text"
                  value={form.jdTechnicalSkills}
                  onChange={(e) => setForm({ ...form, jdTechnicalSkills: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  placeholder="Java, Spring Boot, SQL"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Soft Skills (comma-separated)
                </label>
                <input
                  type="text"
                  value={form.jdSoftSkills}
                  onChange={(e) => setForm({ ...form, jdSoftSkills: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  placeholder="Communication, Teamwork"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={createMutation.isPending || !form.title.trim() || !form.positionId}
                onClick={() => createMutation.mutate()}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {createMutation.isPending ? 'Creating...' : 'Create Vacancy'}
              </button>
            </div>
          </div>
        </div>
      )}

      {publishTargetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <h3 className="mb-3 text-base font-semibold text-slate-900 dark:text-white">
              Publish Vacancy to Channels
            </h3>
            <div className="space-y-2">
              {ALL_CHANNELS.map((ch) => (
                <label
                  key={ch.key}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-800 dark:text-slate-200"
                >
                  <input
                    type="checkbox"
                    checked={selectedChannels.includes(ch.key)}
                    onChange={(e) => {
                      setSelectedChannels((prev) =>
                        e.target.checked
                          ? [...prev, ch.key]
                          : prev.filter((item) => item !== ch.key),
                      );
                    }}
                  />
                  {ch.label}
                </label>
              ))}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPublishTargetId(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={publishMutation.isPending || selectedChannels.length === 0}
                onClick={() => publishMutation.mutate()}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {publishMutation.isPending ? 'Publishing...' : 'Publish Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
