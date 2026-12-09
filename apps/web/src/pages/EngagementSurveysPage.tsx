import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, CheckCircle2, MessageSquarePlus, Plus } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { useAuth } from '../hooks/useAuth';
import { apiClient as api } from '../lib/api';

interface Survey {
  id: string;
  title: string;
  description?: string | null;
  surveyType: string;
  isAnonymous: boolean;
  status: string;
  hasResponded?: boolean;
  _count?: { participations: number; actionPlans: number };
}

interface Analytics {
  surveyId: string;
  title: string;
  responseCount: number;
  enps: number | null;
  minGroupSize: number;
  actionPlans: Array<{ id: string; issue: string; action: string; status: string }>;
}

export const EngagementSurveysPage: React.FC<{ mode?: 'employee' | 'hr' }> = ({
  mode = 'employee',
}) => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const isHr =
    mode === 'hr' &&
    ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'].includes(user?.role ?? '');

  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [surveyType, setSurveyType] = useState('PULSE');
  const [description, setDescription] = useState('');
  const [activeSurveyId, setActiveSurveyId] = useState<string | null>(null);
  const [npsScore, setNpsScore] = useState<number>(8);
  const [comment, setComment] = useState('');

  const { data: surveys = [] } = useQuery<Survey[]>({
    queryKey: ['engagement-surveys', isHr ? 'all' : 'active'],
    queryFn: () =>
      api
        .get('/engagement/surveys', {
          params: isHr ? undefined : { activeOnly: 'true' },
        })
        .then((r) => r.data.data ?? []),
  });

  const { data: analytics } = useQuery<Analytics>({
    queryKey: ['survey-analytics', activeSurveyId],
    queryFn: () =>
      api.get(`/engagement/surveys/${activeSurveyId}/analytics`).then((r) => r.data.data),
    enabled: Boolean(isHr && activeSurveyId),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.post('/engagement/surveys', {
        title,
        surveyType,
        description,
        isAnonymous: true,
        publishNow: true,
      }),
    onSuccess: () => {
      setShowNew(false);
      setTitle('');
      setDescription('');
      qc.invalidateQueries({ queryKey: ['engagement-surveys'] });
    },
  });

  const respondMutation = useMutation({
    mutationFn: (surveyId: string) =>
      api.post(`/engagement/surveys/${surveyId}/respond`, {
        npsScore,
        answers: { feedback: comment },
      }),
    onSuccess: () => {
      setActiveSurveyId(null);
      setComment('');
      qc.invalidateQueries({ queryKey: ['engagement-surveys'] });
    },
  });

  return (
    <AppPageShell>
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              {isHr ? 'Employee Engagement & eNPS' : 'Engagement Surveys'}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {isHr
                ? 'Launch pulse/eNPS surveys, monitor anonymous participation, and track action plans.'
                : 'Share anonymous feedback to help improve workplace culture and collaboration.'}
            </p>
          </div>
          {isHr && (
            <button
              type="button"
              onClick={() => setShowNew(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" /> Launch Survey
            </button>
          )}
        </div>

        {showNew && isHr && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
            <div className="flex justify-between font-bold text-sm">
              <span>Launch Anonymous Survey</span>
              <button type="button" onClick={() => setShowNew(false)} className="text-slate-500">
                Cancel
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Survey Title (e.g. Q4 Pulse & eNPS)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              />
              <select
                value={surveyType}
                onChange={(e) => setSurveyType(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              >
                <option value="PULSE">Pulse Survey</option>
                <option value="ANNUAL">Annual Engagement</option>
                <option value="ENPS">eNPS</option>
                <option value="WELLBEING">Wellbeing</option>
              </select>
            </div>
            <textarea
              rows={2}
              placeholder="Description..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
            />
            <div className="flex justify-end">
              <button
                type="button"
                disabled={!title.trim() || createMutation.isPending}
                onClick={() => createMutation.mutate()}
                className="px-4 py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
              >
                Publish Survey
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {surveys.map((s) => (
            <div
              key={s.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-xs space-y-3"
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[10px] font-semibold uppercase text-brand-600">
                    {s.surveyType} · {s.isAnonymous ? 'Anonymous' : 'Identified'}
                  </span>
                  <h3 className="text-sm font-bold mt-0.5">{s.title}</h3>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold">
                  {s.status}
                </span>
              </div>
              {s.description && <p className="text-slate-500">{s.description}</p>}

              {isHr ? (
                <div className="flex items-center justify-between pt-2">
                  <span className="text-slate-500">
                    {s._count?.participations ?? 0} responses
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveSurveyId(s.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-semibold"
                  >
                    <BarChart3 className="w-3.5 h-3.5" /> View eNPS & Analytics
                  </button>
                </div>
              ) : s.hasResponded ? (
                <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                  <CheckCircle2 className="w-4 h-4" /> Thank you for your feedback
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveSurveyId(s.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" /> Take Survey
                </button>
              )}
            </div>
          ))}
        </div>

        {!isHr && activeSurveyId && (
          <div className="rounded-xl border border-brand-300 dark:border-brand-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs">
            <div className="font-bold text-sm">
              How likely are you to recommend this company as a great place to work? (0–10)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setNpsScore(n)}
                  className={`w-8 h-8 rounded-lg font-bold ${
                    npsScore === n
                      ? 'bg-brand-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              placeholder="Optional comments (anonymous)..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveSurveyId(null)}
                className="px-3 py-1.5 text-slate-500"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => respondMutation.mutate(activeSurveyId)}
                className="px-4 py-2 rounded-lg bg-brand-600 text-white font-semibold"
              >
                Submit Anonymous Response
              </button>
            </div>
          </div>
        )}

        {isHr && analytics && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
            <div className="font-bold text-sm">{analytics.title} — Analytics</div>
            <div className="grid grid-cols-3 gap-4">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <div className="text-slate-500">Total Responses</div>
                <div className="text-xl font-bold mt-1">{analytics.responseCount}</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <div className="text-slate-500">eNPS Score</div>
                <div className="text-xl font-bold mt-1">
                  {analytics.enps !== null ? analytics.enps : '—'}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <div className="text-slate-500">Privacy Threshold</div>
                <div className="text-xl font-bold mt-1">Min {analytics.minGroupSize}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppPageShell>
  );
};
