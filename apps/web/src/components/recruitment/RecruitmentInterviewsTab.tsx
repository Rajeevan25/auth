import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Plus, Video, X, XCircle } from 'lucide-react';
import {
  cancelInterview,
  getApplications,
  getInterviewers,
  getInterviews,
  scheduleInterview,
  type InterviewFormat,
  type InterviewPlatformType,
} from '../../lib/recruitment-api';

interface Props {
  canManage: boolean;
}

export const RecruitmentInterviewsTab: React.FC<Props> = ({ canManage }) => {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    applicationId: '',
    roundName: 'Technical Interview',
    interviewType: 'Technical Interview',
    startLocal: '',
    endLocal: '',
    candidateTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Colombo',
    format: 'ONLINE' as InterviewFormat,
    platformType: 'MS_TEAMS' as InterviewPlatformType,
    meetingLink: '',
    location: '',
    instructions: '',
    interviewerIds: [] as string[],
  });

  const { data: interviews = [], isLoading } = useQuery({
    queryKey: ['recruitment-interviews'],
    queryFn: async () => (await getInterviews()).data.interviews,
  });

  const { data: applications = [] } = useQuery({
    queryKey: ['recruitment-applications-interview'],
    queryFn: async () => (await getApplications()).data.applications,
    enabled: canManage,
  });

  const { data: interviewers = [] } = useQuery({
    queryKey: ['recruitment-interviewers-select'],
    queryFn: async () => (await getInterviewers()).data.interviewers,
    enabled: canManage,
  });

  const scheduleMutation = useMutation({
    mutationFn: () => {
      const startIso = new Date(form.startLocal).toISOString();
      const endIso = new Date(form.endLocal).toISOString();
      return scheduleInterview({
        applicationId: form.applicationId,
        roundName: form.roundName.trim(),
        interviewType: form.interviewType.trim(),
        scheduledStartUtc: startIso,
        scheduledEndUtc: endIso,
        candidateTimeZone: form.candidateTimeZone,
        format: form.format,
        platformType: form.platformType,
        meetingLink: form.meetingLink.trim() || null,
        location: form.location.trim() || null,
        instructions: form.instructions.trim() || null,
        assignments: form.interviewerIds.map((id, idx) => ({
          interviewerId: id,
          role: idx === 0 ? 'LEAD' : 'PANEL',
        })),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruitment-interviews'] });
      queryClient.invalidateQueries({ queryKey: ['recruitment-applications'] });
      setModalOpen(false);
      setErrorMsg(null);
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to schedule interview';
      setErrorMsg(msg);
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => cancelInterview(id, 'Cancelled by HR/Coordinator'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruitment-interviews'] });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          All interview timestamps are stored in UTC and displayed in your local time zone.
        </p>
        {canManage && (
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setForm((f) => ({
                ...f,
                applicationId: applications[0]?.id ?? '',
                interviewerIds: interviewers[0] ? [interviewers[0].id] : [],
              }));
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            Schedule Interview
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Loading interview schedule...
        </div>
      ) : interviews.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          No interviews scheduled yet.
        </div>
      ) : (
        <div className="space-y-3">
          {interviews.map((iv) => (
            <div
              key={iv.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      {iv.interviewCode}
                    </span>
                    <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                      {iv.application.candidate.fullName} — {iv.application.vacancy.title}
                    </h4>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {iv.status}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {new Date(iv.scheduledStartUtc).toLocaleString()} –{' '}
                      {new Date(iv.scheduledEndUtc).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    <span>· {iv.round?.name ?? iv.format}</span>
                    <span>· {iv.platformType.replace('_', ' ')}</span>
                  </div>

                  {iv.meetingLink && (
                    <a
                      href={iv.meetingLink}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      <Video className="h-3.5 w-3.5" />
                      Join Meeting Link
                    </a>
                  )}
                </div>

                {canManage && iv.status !== 'CANCELLED' && iv.status !== 'COMPLETED' && (
                  <button
                    type="button"
                    onClick={() => cancelMutation.mutate(iv.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-slate-700"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Cancel
                  </button>
                )}
              </div>

              <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                {iv.assignments.map((a) => (
                  <span
                    key={a.id}
                    className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {a.interviewer.user?.name ?? a.interviewer.externalName} ({a.role})
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                Schedule Interview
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
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Application *
                </label>
                <select
                  value={form.applicationId}
                  onChange={(e) => setForm({ ...form, applicationId: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">Select application</option>
                  {applications.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.applicationCode} · {a.candidate.fullName} — {a.vacancy.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Round Name *
                </label>
                <input
                  type="text"
                  value={form.roundName}
                  onChange={(e) => setForm({ ...form, roundName: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Platform
                </label>
                <select
                  value={form.platformType}
                  onChange={(e) =>
                    setForm({ ...form, platformType: e.target.value as InterviewPlatformType })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="MS_TEAMS">Microsoft Teams</option>
                  <option value="ZOOM">Zoom</option>
                  <option value="GOOGLE_MEET">Google Meet</option>
                  <option value="WEBEX">Webex</option>
                  <option value="CUSTOM_URL">Custom Meeting URL</option>
                  <option value="PHYSICAL_LOCATION">In-Person Location</option>
                  <option value="TELEPHONE">Telephone</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Start Time (Local) *
                </label>
                <input
                  type="datetime-local"
                  value={form.startLocal}
                  onChange={(e) => setForm({ ...form, startLocal: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  End Time (Local) *
                </label>
                <input
                  type="datetime-local"
                  value={form.endLocal}
                  onChange={(e) => setForm({ ...form, endLocal: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Meeting URL (or paste link)
                </label>
                <input
                  type="url"
                  value={form.meetingLink}
                  onChange={(e) => setForm({ ...form, meetingLink: e.target.value })}
                  placeholder="https://teams.microsoft.com/l/meetup-join/..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Assign Interviewers * (conflict check enabled)
                </label>
                <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 p-2.5 dark:border-slate-700">
                  {interviewers.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Add interviewers in the Interviewers tab first.
                    </p>
                  ) : (
                    interviewers.map((iv) => (
                      <label key={iv.id} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={form.interviewerIds.includes(iv.id)}
                          onChange={(e) => {
                            setForm((prev) => ({
                              ...prev,
                              interviewerIds: e.target.checked
                                ? [...prev.interviewerIds, iv.id]
                                : prev.interviewerIds.filter((id) => id !== iv.id),
                            }));
                          }}
                        />
                        <span>
                          {iv.user?.name ?? iv.externalName}{' '}
                          <span className="text-xs text-slate-400">
                            ({iv.isExternal ? 'External' : iv.designationTitle || 'Internal'})
                          </span>
                        </span>
                      </label>
                    ))
                  )}
                </div>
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
                disabled={
                  scheduleMutation.isPending ||
                  !form.applicationId ||
                  !form.startLocal ||
                  !form.endLocal ||
                  form.interviewerIds.length === 0
                }
                onClick={() => scheduleMutation.mutate()}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {scheduleMutation.isPending ? 'Scheduling...' : 'Schedule & Send .ics'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
