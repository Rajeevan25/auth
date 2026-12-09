import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, BookOpen, CheckCircle2, GraduationCap, PlayCircle } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { apiClient as api } from '../lib/api';

interface Course {
  id: string;
  code: string;
  title: string;
  description?: string | null;
  category: string;
  level: string;
  durationMinutes: number;
  format: string;
  isMandatory: boolean;
}

interface Enrollment {
  id: string;
  status: string;
  assignmentType: string;
  progressPercent: number;
  dueDate?: string | null;
  course: Course;
}

interface Certificate {
  id: string;
  certificateNumber: string;
  verificationCode: string;
  issuedAt: string;
  course: { code: string; title: string };
}

export const MyLearningPage: React.FC = () => {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'my' | 'catalogue' | 'certificates'>('my');

  const { data: enrollments = [] } = useQuery<Enrollment[]>({
    queryKey: ['my-lms-enrollments'],
    queryFn: () => api.get('/lms/me/enrollments').then((r) => r.data.data ?? []),
  });

  const { data: courses = [] } = useQuery<Course[]>({
    queryKey: ['lms-courses'],
    queryFn: () => api.get('/lms/courses').then((r) => r.data.data ?? []),
  });

  const { data: certificates = [] } = useQuery<Certificate[]>({
    queryKey: ['my-lms-certificates'],
    queryFn: () => api.get('/lms/me/certificates').then((r) => r.data.data ?? []),
  });

  const enrollMutation = useMutation({
    mutationFn: (courseId: string) => api.post(`/lms/courses/${courseId}/enroll`, {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-lms-enrollments'] });
      setTab('my');
    },
  });

  const progressMutation = useMutation({
    mutationFn: ({ id, progressPercent }: { id: string; progressPercent: number }) =>
      api.patch(`/lms/enrollments/${id}/progress`, { progressPercent }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-lms-enrollments'] });
      qc.invalidateQueries({ queryKey: ['my-lms-certificates'] });
      qc.invalidateQueries({ queryKey: ['my-skills'] });
    },
  });

  const enrolledIds = new Set(enrollments.map((e) => e.course.id));

  return (
    <AppPageShell>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Learning & Development (LMS)
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Complete assigned training, explore courses, and earn skill-verified certificates.
            </p>
          </div>
          <div className="flex gap-2">
            {(
              [
                { id: 'my', label: `My Learning (${enrollments.length})` },
                { id: 'catalogue', label: `Course Catalogue (${courses.length})` },
                { id: 'certificates', label: `Certificates (${certificates.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-2 rounded-lg text-xs font-semibold ${
                  tab === t.id
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {tab === 'my' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {enrollments.map((en) => (
              <div
                key={en.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-mono text-slate-500">
                      {en.course.code} · {en.assignmentType} · {en.course.format}
                    </div>
                    <h3 className="text-sm font-bold mt-0.5 flex items-center gap-1.5">
                      <GraduationCap className="w-4 h-4 text-brand-500" />
                      {en.course.title}
                    </h3>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold">
                    {en.status}
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>Progress</span>
                    <span className="font-semibold">{en.progressPercent}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-brand-600 transition-all"
                      style={{ width: `${en.progressPercent}%` }}
                    />
                  </div>
                </div>

                {en.status !== 'COMPLETED' ? (
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        progressMutation.mutate({
                          id: en.id,
                          progressPercent: Math.min(100, en.progressPercent + 50),
                        })
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold"
                    >
                      <PlayCircle className="w-3.5 h-3.5" /> +50% Progress
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        progressMutation.mutate({ id: en.id, progressPercent: 100 })
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Mark Complete
                    </button>
                  </div>
                ) : (
                  <div className="text-emerald-600 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" /> Completed & certificate issued
                  </div>
                )}
              </div>
            ))}
            {enrollments.length === 0 && (
              <div className="col-span-2 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-500">
                You are not enrolled in any courses yet. Browse the Course Catalogue to start learning.
              </div>
            )}
          </div>
        )}

        {tab === 'catalogue' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {courses.map((c) => {
              const isEnrolled = enrolledIds.has(c.id);
              return (
                <div
                  key={c.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-xs space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-[10px] font-mono text-slate-500">
                        {c.code} · {c.category} · {c.level}
                      </div>
                      <h3 className="text-sm font-bold mt-0.5 flex items-center gap-1.5">
                        <BookOpen className="w-4 h-4 text-brand-500" />
                        {c.title}
                      </h3>
                    </div>
                    <span className="text-[11px] text-slate-500">{c.durationMinutes}m</span>
                  </div>
                  {c.description && <p className="text-slate-500">{c.description}</p>}
                  {isEnrolled ? (
                    <span className="inline-block px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                      Enrolled
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => enrollMutation.mutate(c.id)}
                      className="px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold"
                    >
                      Enroll Now
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === 'certificates' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {certificates.map((cert) => (
              <div
                key={cert.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-xs space-y-2"
              >
                <div className="flex items-center gap-2 text-amber-600 font-bold">
                  <Award className="w-4 h-4" /> {cert.certificateNumber}
                </div>
                <div className="text-sm font-bold">{cert.course.title}</div>
                <div className="text-slate-500">
                  Issued {new Date(cert.issuedAt).toLocaleDateString()} · Code:{' '}
                  <span className="font-mono">{cert.verificationCode}</span>
                </div>
              </div>
            ))}
            {certificates.length === 0 && (
              <div className="col-span-2 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-500">
                Complete a course to earn your first certificate.
              </div>
            )}
          </div>
        )}
      </div>
    </AppPageShell>
  );
};
