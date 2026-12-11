import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Megaphone, Pin, Plus, Trash2 } from 'lucide-react';
import {
  createDepartmentAnnouncement,
  deleteDepartmentAnnouncement,
  getDepartmentAnnouncements,
  getDepartmentCalendar,
} from '../../lib/departments-api';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { formatShortDate } from './department-ui.utils';

interface DepartmentAnnouncementsTabProps {
  departmentId: string;
  canPost: boolean;
}

export const DepartmentAnnouncementsTab: React.FC<DepartmentAnnouncementsTabProps> = ({
  departmentId,
  canPost,
}) => {
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [isPinned, setIsPinned] = useState(false);

  const announcementsQuery = useQuery({
    queryKey: ['department-announcements', departmentId],
    queryFn: () => getDepartmentAnnouncements(departmentId).then((r) => r.data.announcements),
  });

  const calendarQuery = useQuery({
    queryKey: ['department-calendar', departmentId],
    queryFn: () => getDepartmentCalendar(departmentId).then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: () => createDepartmentAnnouncement(departmentId, { title, body, isPinned }),
    onSuccess: () => {
      setTitle('');
      setBody('');
      setIsPinned(false);
      qc.invalidateQueries({ queryKey: ['department-announcements', departmentId] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (announcementId: string) =>
      deleteDepartmentAnnouncement(departmentId, announcementId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['department-announcements', departmentId] });
    },
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      {/* Announcements */}
      <div className="lg:col-span-2 space-y-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-brand-600" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Department Announcements
            </h2>
          </div>

          {canPost && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (title.trim() && body.trim()) createMutation.mutate();
              }}
              className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2.5"
            >
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Announcement title…"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
              <textarea
                rows={2}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Share an update with your department…"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                  <input
                    type="checkbox"
                    checked={isPinned}
                    onChange={(e) => setIsPinned(e.target.checked)}
                  />
                  Pin announcement
                </label>
                <button
                  type="submit"
                  disabled={!title.trim() || !body.trim() || createMutation.isPending}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Post
                </button>
              </div>
            </form>
          )}

          {announcementsQuery.isLoading ? (
            <div className="py-8 flex justify-center">
              <LoadingSpinner />
            </div>
          ) : (announcementsQuery.data ?? []).length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              No department announcements yet.
            </p>
          ) : (
            <div className="space-y-3">
              {(announcementsQuery.data ?? []).map((a) => (
                <div
                  key={a.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {a.isPinned && <Pin className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                      <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                        {a.title}
                      </h3>
                    </div>
                    {canPost && (
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(a.id)}
                        className="text-slate-400 hover:text-red-500"
                        title="Delete announcement"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line">
                    {a.body}
                  </p>
                  <div className="text-[11px] text-slate-400">
                    {a.createdBy.name} · {formatShortDate(a.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Department Calendar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-brand-600" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            This Month&apos;s Schedule
          </h2>
        </div>

        {calendarQuery.isLoading ? (
          <div className="py-8 flex justify-center">
            <LoadingSpinner />
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            <div>
              <div className="text-[11px] font-bold uppercase text-slate-400 mb-1.5">
                Milestones ({calendarQuery.data?.milestones.length ?? 0})
              </div>
              <div className="space-y-1.5">
                {(calendarQuery.data?.milestones ?? []).slice(0, 6).map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-950/60"
                  >
                    <span className="truncate font-semibold">
                      {m.project.code}: {m.title}
                    </span>
                    <span className="text-[11px] text-slate-500 shrink-0">
                      {formatShortDate(m.dueDate)}
                    </span>
                  </div>
                ))}
                {(calendarQuery.data?.milestones ?? []).length === 0 && (
                  <p className="text-[11px] text-slate-400">No milestones due this month.</p>
                )}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-bold uppercase text-slate-400 mb-1.5">
                Approved Leave ({calendarQuery.data?.leaves.length ?? 0})
              </div>
              <div className="space-y-1.5">
                {(calendarQuery.data?.leaves ?? []).slice(0, 6).map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between gap-2 p-2 rounded-lg bg-amber-50/70 dark:bg-amber-950/30"
                  >
                    <span className="truncate font-semibold">{l.employee.name}</span>
                    <span className="text-[11px] text-slate-500 shrink-0">
                      {formatShortDate(l.startDate)} – {formatShortDate(l.endDate)}
                    </span>
                  </div>
                ))}
                {(calendarQuery.data?.leaves ?? []).length === 0 && (
                  <p className="text-[11px] text-slate-400">No approved leave this month.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
