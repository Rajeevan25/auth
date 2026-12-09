import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GraduationCap, Plus, Users } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { apiClient as api } from '../lib/api';

interface Overview {
  publishedCourses: number;
  learningPaths: number;
  totalEnrollments: number;
  completedEnrollments: number;
  completionRate: number;
  activeCertificates: number;
}

interface Course {
  id: string;
  code: string;
  title: string;
  category: string;
  level: string;
  format: string;
  _count: { enrollments: number };
}

export const LmsAdminPage: React.FC = () => {
  const qc = useQueryClient();
  const [showNew, setShowNew] = useState(false);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Technical Skills');
  const [level, setLevel] = useState('BEGINNER');
  const [format, setFormat] = useState('VIDEO');
  const [description, setDescription] = useState('');

  const { data: overview } = useQuery<Overview>({
    queryKey: ['lms-overview'],
    queryFn: () => api.get('/lms/overview').then((r) => r.data.data),
  });

  const { data: courses = [] } = useQuery<Course[]>({
    queryKey: ['lms-admin-courses'],
    queryFn: () => api.get('/lms/courses?includeDrafts=true').then((r) => r.data.data ?? []),
  });

  const createCourseMutation = useMutation({
    mutationFn: () =>
      api.post('/lms/courses', {
        code,
        title,
        category,
        level,
        format,
        description,
      }),
    onSuccess: () => {
      setShowNew(false);
      setCode('');
      setTitle('');
      setDescription('');
      qc.invalidateQueries({ queryKey: ['lms-admin-courses'] });
      qc.invalidateQueries({ queryKey: ['lms-overview'] });
    },
  });

  const assignAllMutation = useMutation({
    mutationFn: (courseId: string) => api.post(`/lms/courses/${courseId}/assign`, {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lms-admin-courses'] });
      qc.invalidateQueries({ queryKey: ['lms-overview'] });
    },
  });

  return (
    <AppPageShell>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              LMS Administration
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Manage course catalogue, mandatory company-wide assignments, and completion rates.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNew(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" /> Create Course
          </button>
        </div>

        {overview && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {[
              { label: 'Courses', value: overview.publishedCourses },
              { label: 'Paths', value: overview.learningPaths },
              { label: 'Enrollments', value: overview.totalEnrollments },
              { label: 'Completion Rate', value: `${overview.completionRate}%` },
              { label: 'Certificates', value: overview.activeCertificates },
            ].map((k) => (
              <div
                key={k.label}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
              >
                <div className="text-[11px] text-slate-500">{k.label}</div>
                <div className="text-xl font-bold mt-1">{k.value}</div>
              </div>
            ))}
          </div>
        )}

        {showNew && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between font-bold text-sm">
              <span>New Course</span>
              <button type="button" onClick={() => setShowNew(false)} className="text-xs text-slate-500">
                Cancel
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                type="text"
                placeholder="Code (e.g. SEC-101)"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              />
              <input
                type="text"
                placeholder="Course Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 md:col-span-2"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              >
                {[
                  'Technical Skills',
                  'Software Engineering',
                  'Cybersecurity',
                  'Leadership & Management',
                  'HR & Compliance',
                  'Communication',
                ].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              >
                <option value="BEGINNER">Beginner</option>
                <option value="INTERMEDIATE">Intermediate</option>
                <option value="ADVANCED">Advanced</option>
              </select>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              >
                <option value="VIDEO">Video</option>
                <option value="DOCUMENT">PDF / Document</option>
                <option value="SCORM">SCORM Package</option>
                <option value="LIVE">Live Session</option>
                <option value="EXTERNAL">External Link</option>
              </select>
            </div>
            <textarea
              rows={3}
              placeholder="Learning objectives..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
            />
            <div className="flex justify-end">
              <button
                type="button"
                disabled={!code.trim() || !title.trim() || createCourseMutation.isPending}
                onClick={() => createCourseMutation.mutate()}
                className="px-4 py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
              >
                Save Course
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {courses.map((c) => (
            <div
              key={c.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-xs space-y-3"
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-mono text-[10px] text-slate-500">
                    {c.code} · {c.category} · {c.level}
                  </div>
                  <h3 className="text-sm font-bold flex items-center gap-1.5 mt-0.5">
                    <GraduationCap className="w-4 h-4 text-brand-500" />
                    {c.title}
                  </h3>
                </div>
                <span className="text-slate-500">{c._count.enrollments} enrolled</span>
              </div>
              <button
                type="button"
                onClick={() => assignAllMutation.mutate(c.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-semibold"
              >
                <Users className="w-3.5 h-3.5" /> Assign Mandatory to All Employees
              </button>
            </div>
          ))}
        </div>
      </div>
    </AppPageShell>
  );
};
