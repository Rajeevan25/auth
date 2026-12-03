import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ClipboardCheck, Plus, Star } from 'lucide-react';
import {
  acknowledgePerformanceReview,
  createOrGetPerformanceReview,
  getPerformanceCycles,
  getPerformanceReviews,
  submitManagerReview,
  submitSelfAssessment,
} from '../../lib/performance-api';
import { useAuth } from '../../hooks/useAuth';
import type {
  AssessmentDimension,
  PerformanceReviewItem,
  ReviewStatus,
} from '../../types';

const DIMENSION_META: Record<
  AssessmentDimension,
  { label: string; description: string }
> = {
  GOALS_KPI: {
    label: 'Goals & KPIs',
    description: 'Achievement of agreed objectives and measurable targets',
  },
  QUALITY: {
    label: 'Quality',
    description: 'Accuracy, thoroughness, and quality of deliverables',
  },
  PRODUCTIVITY: {
    label: 'Productivity',
    description: 'Effective, timely delivery of work',
  },
  COMPETENCIES: {
    label: 'Competencies',
    description: 'Technical and role-specific skills',
  },
  COLLABORATION: {
    label: 'Collaboration',
    description: 'Teamwork, communication, and cross-team support',
  },
  OWNERSHIP: {
    label: 'Ownership',
    description: 'Accountability, initiative, and problem-solving',
  },
  DEVELOPMENT: {
    label: 'Development',
    description: 'Continuous learning and skill improvement',
  },
  VALUES_CONDUCT: {
    label: 'Values & Conduct',
    description: 'Relevant, documented workplace behaviours',
  },
};

const REVIEW_BADGE: Record<ReviewStatus, string> = {
  NOT_STARTED:
    'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  SELF_SUBMITTED:
    'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  MANAGER_REVIEWED:
    'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  CALIBRATED:
    'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
  ACKNOWLEDGED:
    'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
};

export const PerformanceAssessmentsTab: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedReview, setSelectedReview] =
    useState<PerformanceReviewItem | null>(null);
  const [selectedCycleId, setSelectedCycleId] = useState('');
  const [summaryText, setSummaryText] = useState('');
  const [scoresState, setScoresState] = useState<
    Record<AssessmentDimension, { score: number; comment: string }>
  >({} as Record<AssessmentDimension, { score: number; comment: string }>);

  const { data: reviews, isLoading } = useQuery({
    queryKey: ['performance-reviews'],
    queryFn: async () => {
      const res = await getPerformanceReviews();
      return res.data.reviews;
    },
  });

  const { data: cycles } = useQuery({
    queryKey: ['performance-cycles'],
    queryFn: async () => {
      const res = await getPerformanceCycles();
      return res.data.cycles;
    },
  });

  const openReviewEditor = (review: PerformanceReviewItem) => {
    const isSelf = review.revieweeId === user?.id;
    const map = {} as Record<
      AssessmentDimension,
      { score: number; comment: string }
    >;
    for (const d of review.dimensionScores) {
      map[d.dimension] = {
        score: Number(
          isSelf ? (d.selfScore ?? 3) : (d.managerScore ?? d.selfScore ?? 3),
        ),
        comment:
          (isSelf ? d.selfComment : d.managerComment) ?? '',
      };
    }
    setScoresState(map);
    setSummaryText(
      (isSelf ? review.selfSummary : review.managerSummary) ?? '',
    );
    setSelectedReview(review);
  };

  const startMutation = useMutation({
    mutationFn: createOrGetPerformanceReview,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['performance-reviews'] });
      openReviewEditor(res.data.review);
    },
  });

  const selfMutation = useMutation({
    mutationFn: ({
      reviewId,
      payload,
    }: {
      reviewId: string;
      payload: Parameters<typeof submitSelfAssessment>[1];
    }) => submitSelfAssessment(reviewId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['performance-reviews'] });
      setSelectedReview(null);
    },
  });

  const managerMutation = useMutation({
    mutationFn: ({
      reviewId,
      payload,
    }: {
      reviewId: string;
      payload: Parameters<typeof submitManagerReview>[1];
    }) => submitManagerReview(reviewId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['performance-reviews'] });
      setSelectedReview(null);
    },
  });

  const ackMutation = useMutation({
    mutationFn: acknowledgePerformanceReview,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['performance-reviews'] });
      setSelectedReview(null);
    },
  });

  const handleSaveAssessment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReview) return;
    const isSelf = selectedReview.revieweeId === user?.id;
    const dimensions = Object.entries(scoresState).map(([dim, val]) => ({
      dimension: dim as AssessmentDimension,
      score: Number(val.score),
      comment: val.comment.trim() || null,
    }));

    if (isSelf) {
      selfMutation.mutate({
        reviewId: selectedReview.id,
        payload: { selfSummary: summaryText.trim() || null, dimensions },
      });
    } else {
      managerMutation.mutate({
        reviewId: selectedReview.id,
        payload: { managerSummary: summaryText.trim() || null, dimensions },
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            8-Dimension Performance Assessments
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Balanced evaluation across Goals & KPIs, Quality, Productivity,
            Competencies, Collaboration, Ownership, Development, and Values.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedCycleId}
            onChange={(e) => setSelectedCycleId(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
          >
            <option value="">Select cycle to start...</option>
            {(cycles ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!selectedCycleId || startMutation.isPending}
            onClick={() => startMutation.mutate({ cycleId: selectedCycleId })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            My Assessment
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-sm text-slate-500">
          Loading assessments...
        </div>
      ) : (reviews ?? []).length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <ClipboardCheck className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No performance assessments yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Select an active review cycle above to begin your self-assessment.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(reviews ?? []).map((rev) => (
            <div
              key={rev.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-medium ${REVIEW_BADGE[rev.status]}`}
                  >
                    {rev.status.replace('_', ' ')}
                  </span>
                  <span className="text-xs text-slate-500">
                    {rev.cycle?.name}
                  </span>
                </div>
                <h4 className="text-base font-semibold text-slate-900 dark:text-white pt-1">
                  {rev.reviewee?.name}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Reviewer: {rev.reviewer?.name ?? '—'}
                </p>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="flex gap-4 text-xs">
                  <div>
                    <span className="text-slate-500">Self: </span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {rev.selfOverallScore ? `${rev.selfOverallScore}/5` : '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Manager: </span>
                    <span className="font-semibold text-blue-600 dark:text-blue-400">
                      {rev.managerOverallScore
                        ? `${rev.managerOverallScore}/5`
                        : '—'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openReviewEditor(rev)}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200"
                >
                  Open Assessment
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 8-Dimension Assessment Modal */}
      {selectedReview && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  {selectedReview.revieweeId === user?.id
                    ? 'Self-Assessment'
                    : `Manager Review: ${selectedReview.reviewee?.name}`}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedReview.cycle?.name} · Rate each dimension from 1 to 5
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded text-xs font-medium ${REVIEW_BADGE[selectedReview.status]}`}
              >
                {selectedReview.status.replace('_', ' ')}
              </span>
            </div>

            <form onSubmit={handleSaveAssessment} className="space-y-3">
              {selectedReview.dimensionScores.map((dim) => {
                const meta = DIMENSION_META[dim.dimension];
                const state = scoresState[dim.dimension] ?? {
                  score: 3,
                  comment: '',
                };
                return (
                  <div
                    key={dim.id}
                    className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-2"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">
                          {meta.label}{' '}
                          <span className="text-xs font-normal text-slate-500">
                            ({Number(dim.weight)}%)
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {meta.description}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Star className="w-4 h-4 text-amber-500" />
                        <input
                          type="number"
                          min={1}
                          max={5}
                          step={0.5}
                          value={state.score}
                          onChange={(e) =>
                            setScoresState((prev) => ({
                              ...prev,
                              [dim.dimension]: {
                                ...state,
                                score: Number(e.target.value),
                              },
                            }))
                          }
                          className="w-20 px-2.5 py-1 text-sm rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                    {selectedReview.revieweeId !== user?.id &&
                      dim.selfScore && (
                        <div className="text-xs text-blue-600 dark:text-blue-400">
                          Employee Self-Score: {dim.selfScore}/5
                          {dim.selfComment ? ` — "${dim.selfComment}"` : ''}
                        </div>
                      )}
                    <input
                      type="text"
                      placeholder="Evidence / comment..."
                      value={state.comment}
                      onChange={(e) =>
                        setScoresState((prev) => ({
                          ...prev,
                          [dim.dimension]: {
                            ...state,
                            comment: e.target.value,
                          },
                        }))
                      }
                      className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                  </div>
                );
              })}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Overall Summary
                </label>
                <textarea
                  rows={2}
                  value={summaryText}
                  onChange={(e) => setSummaryText(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                {selectedReview.revieweeId === user?.id &&
                  selectedReview.status === 'MANAGER_REVIEWED' && (
                    <button
                      type="button"
                      onClick={() => ackMutation.mutate(selectedReview.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium mr-auto"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Acknowledge Review
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => setSelectedReview(null)}
                  className="px-4 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={selfMutation.isPending || managerMutation.isPending}
                  className="px-4 py-2 text-sm rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium"
                >
                  Submit Assessment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
