import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, XCircle } from 'lucide-react';
import {
  getApplications,
  getPipelines,
  getVacancies,
  moveApplicationStage,
  type ApplicationItem,
} from '../../lib/recruitment-api';

interface Props {
  canManage: boolean;
}

export const RecruitmentPipelineTab: React.FC<Props> = ({ canManage }) => {
  const queryClient = useQueryClient();
  const [vacancyFilter, setVacancyFilter] = useState('');
  const [rejectTarget, setRejectTarget] = useState<ApplicationItem | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const { data: pipelines = [] } = useQuery({
    queryKey: ['recruitment-pipelines'],
    queryFn: async () => (await getPipelines()).data.pipelines,
  });

  const { data: vacancies = [] } = useQuery({
    queryKey: ['recruitment-vacancies-pipeline'],
    queryFn: async () => (await getVacancies()).data.vacancies,
  });

  const { data: applications = [] } = useQuery({
    queryKey: ['recruitment-applications-pipeline', vacancyFilter],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (vacancyFilter) params.vacancyId = vacancyFilter;
      return (await getApplications(params)).data.applications;
    },
  });

  const activePipeline = pipelines[0];
  const stages = activePipeline?.stages ?? [];

  const moveMutation = useMutation({
    mutationFn: ({
      id,
      toStageId,
      toStatus,
      rejectionReason,
    }: {
      id: string;
      toStageId?: string;
      toStatus?: ApplicationItem['status'];
      rejectionReason?: string;
    }) => moveApplicationStage(id, { toStageId, toStatus, rejectionReason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruitment-applications-pipeline'] });
      queryClient.invalidateQueries({ queryKey: ['recruitment-applications'] });
      setRejectTarget(null);
      setRejectReason('');
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <select
            value={vacancyFilter}
            onChange={(e) => setVacancyFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <option value="">All Vacancies</option>
            {vacancies.map((v) => (
              <option key={v.id} value={v.id}>
                {v.vacancyCode} · {v.title}
              </option>
            ))}
          </select>
          {activePipeline && (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Pipeline: <strong>{activePipeline.name}</strong>
            </span>
          )}
        </div>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-4">
        {stages.map((stage, idx) => {
          const stageApps = applications.filter(
            (a) =>
              a.status !== 'REJECTED' &&
              a.status !== 'WITHDRAWN' &&
              (a.currentStage?.id === stage.id ||
                (!a.currentStage && a.status === stage.mappedStatus)),
          );
          const nextStage = stages[idx + 1];

          return (
            <div
              key={stage.id}
              className="flex w-72 shrink-0 flex-col rounded-xl border border-slate-200 bg-slate-100/70 p-3 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: stage.color }}
                  />
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                    {stage.name}
                  </span>
                </div>
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {stageApps.length}
                </span>
              </div>

              <div className="space-y-2.5">
                {stageApps.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-400 dark:border-slate-700">
                    Empty
                  </div>
                ) : (
                  stageApps.map((app) => (
                    <div
                      key={app.id}
                      className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {app.candidate.fullName}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {app.vacancy.title}
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-slate-400">
                        {app.applicationCode} · {app.source.replace('_', ' ')}
                      </div>

                      {canManage && (
                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
                          {nextStage ? (
                            <button
                              type="button"
                              onClick={() =>
                                moveMutation.mutate({
                                  id: app.id,
                                  toStageId: nextStage.id,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded bg-indigo-50 px-2 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                            >
                              {nextStage.name}
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          ) : (
                            <span />
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setRejectTarget(app);
                              setRejectReason('');
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-red-600 hover:text-red-500"
                          >
                            <XCircle className="h-3 w-3" />
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Reject Application — {rejectTarget.candidate.fullName}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Rejection is recorded only for <strong>{rejectTarget.vacancy.title}</strong>.
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason for rejection (required)..."
              className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={moveMutation.isPending || !rejectReason.trim()}
                onClick={() =>
                  moveMutation.mutate({
                    id: rejectTarget.id,
                    toStatus: 'REJECTED',
                    rejectionReason: rejectReason.trim(),
                  })
                }
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-50"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
