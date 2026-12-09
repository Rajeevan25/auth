import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Briefcase, Compass, Sparkles, Target } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { apiClient as api } from '../lib/api';

interface Skill {
  id: string;
  code: string;
  name: string;
  category: string;
  skillType: string;
}

interface EmployeeSkill {
  id: string;
  skillId: string;
  selfLevel: number;
  managerLevel?: number | null;
  verifiedLevel?: number | null;
  verificationSource?: string | null;
  skill: Skill;
}

interface JobProfile {
  id: string;
  code: string;
  title: string;
  jobFamily: string;
}

interface Opportunity {
  id: string;
  title: string;
  type: string;
  departmentName?: string | null;
  description: string;
  commitmentHours?: number | null;
}

export const MySkillsCareerPage: React.FC = () => {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'skills' | 'gaps' | 'marketplace'>('skills');
  const [selectedSkillId, setSelectedSkillId] = useState('');
  const [selfLevel, setSelfLevel] = useState(3);
  const [targetProfileId, setTargetProfileId] = useState('');

  const { data: allSkills = [] } = useQuery<Skill[]>({
    queryKey: ['skills-catalogue'],
    queryFn: () => api.get('/skills-career/skills').then((r) => r.data.data ?? []),
  });

  const { data: mySkills = [] } = useQuery<EmployeeSkill[]>({
    queryKey: ['my-skills'],
    queryFn: () => api.get('/skills-career/me/skills').then((r) => r.data.data ?? []),
  });

  const { data: jobProfiles = [] } = useQuery<JobProfile[]>({
    queryKey: ['job-profiles'],
    queryFn: () => api.get('/skills-career/job-profiles').then((r) => r.data.data ?? []),
  });

  const { data: gapAnalysis } = useQuery<{
    gaps: Array<{
      skillId: string;
      skillName: string;
      requiredLevel: number;
      currentLevel: number;
      gap: number;
    }>;
    recommendedCourses: Array<{ id: string; code: string; title: string; level: string }>;
  }>({
    queryKey: ['skill-gap-analysis', targetProfileId],
    queryFn: () =>
      api.get(`/skills-career/gap-analysis/${targetProfileId}`).then((r) => r.data.data),
    enabled: Boolean(targetProfileId),
  });

  const { data: opportunities = [] } = useQuery<Opportunity[]>({
    queryKey: ['internal-opportunities'],
    queryFn: () => api.get('/skills-career/opportunities').then((r) => r.data.data ?? []),
  });

  const { data: myApps = [] } = useQuery<Array<{ opportunityId: string; status: string }>>({
    queryKey: ['my-internal-applications'],
    queryFn: () => api.get('/skills-career/me/applications').then((r) => r.data.data ?? []),
  });

  const saveSkillMutation = useMutation({
    mutationFn: () =>
      api.post('/skills-career/me/skills', {
        skillId: selectedSkillId,
        selfLevel,
      }),
    onSuccess: () => {
      setSelectedSkillId('');
      qc.invalidateQueries({ queryKey: ['my-skills'] });
    },
  });

  const applyMutation = useMutation({
    mutationFn: (opportunityId: string) =>
      api.post(`/skills-career/opportunities/${opportunityId}/apply`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-internal-applications'] }),
  });

  const appliedIds = new Set(myApps.map((a) => a.opportunityId));

  return (
    <AppPageShell>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Skills & Career Growth
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Track your skill proficiency, analyze role gaps, and apply for internal gigs & vacancies.
            </p>
          </div>
          <div className="flex gap-2">
            {(
              [
                { id: 'skills', label: `My Skills (${mySkills.length})` },
                { id: 'gaps', label: 'Role Gap Analysis' },
                { id: 'marketplace', label: `Internal Marketplace (${opportunities.length})` },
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

        {tab === 'skills' && (
          <div className="space-y-5">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-end gap-3 text-xs">
              <div className="flex-1 min-w-[200px] space-y-1">
                <label className="font-semibold">Add / Update Skill</label>
                <select
                  value={selectedSkillId}
                  onChange={(e) => setSelectedSkillId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
                >
                  <option value="">Select a skill...</option>
                  {allSkills.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.category})
                    </option>
                  ))}
                </select>
              </div>
              <div className="w-44 space-y-1">
                <label className="font-semibold">Self Rating (1–5)</label>
                <select
                  value={selfLevel}
                  onChange={(e) => setSelfLevel(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
                >
                  <option value={1}>1 – Awareness</option>
                  <option value={2}>2 – Beginner</option>
                  <option value={3}>3 – Intermediate</option>
                  <option value={4}>4 – Advanced</option>
                  <option value={5}>5 – Expert</option>
                </select>
              </div>
              <button
                type="button"
                disabled={!selectedSkillId || saveSkillMutation.isPending}
                onClick={() => saveSkillMutation.mutate()}
                className="px-4 py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
              >
                Save Skill
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {mySkills.map((es) => (
                <div
                  key={es.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm">{es.skill.name}</span>
                    <Sparkles className="w-4 h-4 text-brand-500" />
                  </div>
                  <div className="text-[11px] text-slate-500">{es.skill.category}</div>
                  <div className="flex gap-3 pt-1 text-[11px]">
                    <span>Self: {es.selfLevel}/5</span>
                    {es.managerLevel && <span>Manager: {es.managerLevel}/5</span>}
                    {es.verifiedLevel && (
                      <span className="text-emerald-600 font-semibold">
                        Verified: {es.verifiedLevel}/5
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'gaps' && (
          <div className="space-y-4 text-xs">
            <select
              value={targetProfileId}
              onChange={(e) => setTargetProfileId(e.target.value)}
              className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5"
            >
              <option value="">Select a target job profile to compare...</option>
              {jobProfiles.map((jp) => (
                <option key={jp.id} value={jp.id}>
                  {jp.title} ({jp.jobFamily})
                </option>
              ))}
            </select>

            {gapAnalysis && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                  <div className="font-bold text-sm flex items-center gap-2">
                    <Target className="w-4 h-4 text-brand-500" /> Skill Gaps
                  </div>
                  {gapAnalysis.gaps.map((g) => (
                    <div key={g.skillId} className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                      <span>{g.skillName}</span>
                      <span>
                        Current {g.currentLevel} / Required {g.requiredLevel}{' '}
                        {g.gap > 0 ? (
                          <span className="text-amber-600 font-bold">(Gap {g.gap})</span>
                        ) : (
                          <span className="text-emerald-600 font-bold">(Met)</span>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                  <div className="font-bold text-sm flex items-center gap-2">
                    <Compass className="w-4 h-4 text-brand-500" /> Recommended LMS Courses
                  </div>
                  {gapAnalysis.recommendedCourses.map((c) => (
                    <div key={c.id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                      <div className="font-bold">{c.title}</div>
                      <div className="text-[11px] text-slate-500">{c.code} · {c.level}</div>
                    </div>
                  ))}
                  {gapAnalysis.recommendedCourses.length === 0 && (
                    <div className="text-slate-500">No course recommendations needed.</div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'marketplace' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {opportunities.map((opp) => {
              const applied = appliedIds.has(opp.id);
              return (
                <div
                  key={opp.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-xs space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-[10px] font-semibold uppercase text-brand-600">
                        {opp.type} {opp.departmentName ? `· ${opp.departmentName}` : ''}
                      </div>
                      <h3 className="text-sm font-bold flex items-center gap-1.5 mt-0.5">
                        <Briefcase className="w-4 h-4 text-brand-500" />
                        {opp.title}
                      </h3>
                    </div>
                  </div>
                  <p className="text-slate-500">{opp.description}</p>
                  {applied ? (
                    <span className="inline-block px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                      Applied
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => applyMutation.mutate(opp.id)}
                      className="px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold"
                    >
                      Express Interest / Apply
                    </button>
                  )}
                </div>
              );
            })}
            {opportunities.length === 0 && (
              <div className="col-span-2 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-500">
                No internal opportunities published yet.
              </div>
            )}
          </div>
        )}
      </div>
    </AppPageShell>
  );
};
