import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ClipboardCheck, Lock, X } from 'lucide-react';
import {
  getEvaluationTemplates,
  getInterviews,
  submitInterviewEvaluation,
  type InterviewItem,
  type InterviewRecommendation,
} from '../../lib/recruitment-api';

interface Props {
  userId: string;
}

export const RecruitmentAssessmentsTab: React.FC<Props> = ({ userId }) => {
  const queryClient = useQueryClient();
  const [activeInterview, setActiveInterview] = useState<InterviewItem | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [recommendation, setRecommendation] =
    useState<InterviewRecommendation>('HIRE');
  const [strengths, setStrengths] = useState('');
  const [improvements, setImprovements] = useState('');
  const [evidence, setEvidence] = useState('');

  const { data: interviews = [], isLoading } = useQuery({
    queryKey: ['recruitment-interviews-assessments'],
    queryFn: async () => (await getInterviews()).data.interviews,
  });

  const { data: templates = [] } = useQuery({
    queryKey: ['recruitment-eval-templates'],
    queryFn: async () => (await getEvaluationTemplates()).data.templates,
  });

  const activeTemplate = templates[0];

  const submitMutation = useMutation({
    mutationFn: () => {
      if (!activeInterview || !activeTemplate) throw new Error('Missing template');
      return submitInterviewEvaluation(activeInterview.id, {
        ratings: activeTemplate.criteria.map((c) => ({
          area: c.area,
          weightPercent: c.weightPercent,
          score: scores[c.area] ?? 3,
        })),
        strengths: strengths.trim() || null,
        improvements: improvements.trim() || null,
        evidence: evidence.trim() || null,
        recommendation,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruitment-interviews-assessments'] });
      queryClient.invalidateQueries({ queryKey: ['recruitment-interviews'] });
      setActiveInterview(null);
    },
  });

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500 dark:text-slate-400">
        Structured weighted assessments. Peer evaluations remain blind-locked until you submit your own evaluation.
      </p>

      {isLoading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Loading assessments...
        </div>
      ) : interviews.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          No interviews available for assessment yet.
        </div>
      ) : (
        <div className="space-y-4">
          {interviews.map((iv) => {
            const myAssignment = iv.assignments.find(
              (a) => a.interviewer.userId === userId,
            );
            const canSubmit =
              myAssignment != null &&
              myAssignment.role !== 'OBSERVER' &&
              !myAssignment.evaluation;

            return (
              <div
                key={iv.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        {iv.interviewCode}
                      </span>
                      <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                        {iv.application.candidate.fullName} — {iv.application.vacancy.title}
                      </h4>
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {new Date(iv.scheduledStartUtc).toLocaleString()}
                    </div>
                  </div>

                  {canSubmit && (
                    <button
                      type="button"
                      onClick={() => {
                        const init: Record<string, number> = {};
                        activeTemplate?.criteria.forEach((c) => {
                          init[c.area] = 3;
                        });
                        setScores(init);
                        setRecommendation('HIRE');
                        setStrengths('');
                        setImprovements('');
                        setEvidence('');
                        setActiveInterview(iv);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500"
                    >
                      <ClipboardCheck className="h-4 w-4" />
                      Submit Assessment
                    </button>
                  )}
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {iv.assignments.map((a) => (
                    <div
                      key={a.id}
                      className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800"
                    >
                      <div className="font-medium text-slate-900 dark:text-white">
                        {a.interviewer.user?.name ?? a.interviewer.externalName} ({a.role})
                      </div>
                      {!a.evaluation ? (
                        <div className="mt-1 text-slate-400">Pending feedback</div>
                      ) : a.evaluation.redacted ? (
                        <div className="mt-1 inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                          <Lock className="h-3 w-3" />
                          Submitted (blind-locked until you submit)
                        </div>
                      ) : (
                        <div className="mt-1 space-y-0.5 text-slate-600 dark:text-slate-300">
                          <div className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="h-3 w-3" />
                            Score: {a.evaluation.weightedScore} / 5 ·{' '}
                            {a.evaluation.recommendation?.replace(/_/g, ' ')}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeInterview && activeTemplate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                Evaluation: {activeInterview.application.candidate.fullName}
              </h3>
              <button
                type="button"
                onClick={() => setActiveInterview(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              {activeTemplate.criteria.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800"
                >
                  <div>
                    <div className="text-sm font-medium text-slate-900 dark:text-white">
                      {c.area}
                    </div>
                    <div className="text-xs text-slate-500">Weight: {c.weightPercent}%</div>
                  </div>
                  <select
                    value={scores[c.area] ?? 3}
                    onChange={(e) =>
                      setScores({ ...scores, [c.area]: Number(e.target.value) })
                    }
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value={1}>1 - Poor</option>
                    <option value={2}>2 - Below expectations</option>
                    <option value={3}>3 - Meets expectations</option>
                    <option value={4}>4 - Above expectations</option>
                    <option value={5}>5 - Excellent</option>
                  </select>
                </div>
              ))}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Recommendation *
                </label>
                <select
                  value={recommendation}
                  onChange={(e) =>
                    setRecommendation(e.target.value as InterviewRecommendation)
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="STRONG_HIRE">Strong Hire</option>
                  <option value="HIRE">Hire</option>
                  <option value="HOLD">Hold / Further Evaluation</option>
                  <option value="NO_HIRE">No Hire</option>
                  <option value="STRONG_NO_HIRE">Strong No Hire</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Strengths
                </label>
                <textarea
                  rows={2}
                  value={strengths}
                  onChange={(e) => setStrengths(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Areas for Improvement
                </label>
                <textarea
                  rows={2}
                  value={improvements}
                  onChange={(e) => setImprovements(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Evidence & Examples
                </label>
                <textarea
                  rows={2}
                  value={evidence}
                  onChange={(e) => setEvidence(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveInterview(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitMutation.isPending}
                onClick={() => submitMutation.mutate()}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {submitMutation.isPending ? 'Submitting...' : 'Submit Evaluation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
