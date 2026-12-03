import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, MessageSquare, Plus, Send } from 'lucide-react';
import {
  getFeedbackRequests,
  getRecognitions,
  giveRecognition,
  request360Feedback,
  submit360Feedback,
} from '../../lib/performance-api';
import { getUsers } from '../../lib/hrm-api';
import { useAuth } from '../../hooks/useAuth';
import type { FeedbackRelationship, FeedbackRequestItem } from '../../types';

export const PerformanceFeedbackTab: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [showRequestModal, setShowRequestModal] = useState(false);
  const [showRecModal, setShowRecModal] = useState(false);
  const [answeringReq, setAnsweringReq] = useState<FeedbackRequestItem | null>(
    null,
  );

  // 360 Request Form
  const [subjectUserId, setSubjectUserId] = useState('');
  const [reviewerId, setReviewerId] = useState('');
  const [relationship, setRelationship] =
    useState<FeedbackRelationship>('PEER');
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [prompt, setPrompt] = useState('');

  // 360 Answer Form
  const [overallRating, setOverallRating] = useState('4');
  const [strengths, setStrengths] = useState('');
  const [improvements, setImprovements] = useState('');

  // Recognition Form
  const [recRecipientId, setRecRecipientId] = useState('');
  const [badge, setBadge] = useState('STAR_PERFORMER');
  const [message, setMessage] = useState('');

  const { data: requests } = useQuery({
    queryKey: ['performance-feedback'],
    queryFn: async () => (await getFeedbackRequests()).data.requests,
  });

  const { data: recognitions } = useQuery({
    queryKey: ['performance-recognitions'],
    queryFn: async () => (await getRecognitions()).data.recognitions,
  });

  const { data: usersList } = useQuery({
    queryKey: ['users-picker-perf'],
    queryFn: async () => (await getUsers({ limit: 100 })).data.users ?? [],
  });

  const requestMutation = useMutation({
    mutationFn: request360Feedback,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['performance-feedback'] });
      setShowRequestModal(false);
      setPrompt('');
    },
  });

  const submitFeedbackMutation = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: Parameters<typeof submit360Feedback>[1];
    }) => submit360Feedback(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['performance-feedback'] });
      setAnsweringReq(null);
      setStrengths('');
      setImprovements('');
    },
  });

  const recMutation = useMutation({
    mutationFn: giveRecognition,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['performance-recognitions'] });
      setShowRecModal(false);
      setMessage('');
    },
  });

  const users = usersList ?? [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* 360° Feedback Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-blue-500" />
              360° Feedback
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Peer, manager, direct report, and stakeholder feedback.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSubjectUserId(user?.id ?? '');
              setShowRequestModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            Request 360°
          </button>
        </div>

        <div className="space-y-3">
          {(requests ?? []).length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center text-xs text-slate-500">
              No 360° feedback requests yet.
            </div>
          ) : (
            (requests ?? []).map((req) => (
              <div
                key={req.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    For: {req.subjectUser?.name} ({req.relationship})
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded font-medium ${
                      req.status === 'SUBMITTED'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
                    }`}
                  >
                    {req.status}
                  </span>
                </div>
                <div className="text-xs text-slate-500">
                  Reviewer: {req.reviewer?.name ?? 'Anonymous'}
                </div>
                {req.response ? (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs space-y-1">
                    <div className="font-medium text-blue-600 dark:text-blue-400">
                      Rating: {req.response.overallRating}/5
                    </div>
                    <p className="text-slate-700 dark:text-slate-300">
                      <strong>Strengths:</strong> {req.response.strengths}
                    </p>
                    {req.response.improvements && (
                      <p className="text-slate-600 dark:text-slate-400">
                        <strong>Improvements:</strong>{' '}
                        {req.response.improvements}
                      </p>
                    )}
                  </div>
                ) : (
                  req.reviewerId === user?.id && (
                    <button
                      type="button"
                      onClick={() => setAnsweringReq(req)}
                      className="mt-1 inline-flex items-center gap-1 px-3 py-1 rounded bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs font-medium"
                    >
                      <Send className="w-3 h-3" />
                      Submit Feedback
                    </button>
                  )
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Achievements & Recognition Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" />
              Achievements & Recognition
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Celebrate milestones, teamwork, and high performance.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowRecModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            Give Recognition
          </button>
        </div>

        <div className="space-y-3">
          {(recognitions ?? []).length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center text-xs text-slate-500">
              No recognitions posted yet.
            </div>
          ) : (
            (recognitions ?? []).map((rec) => (
              <div
                key={rec.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    {rec.recipient?.name}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 text-[11px] font-medium">
                    {rec.badge.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  {rec.message}
                </p>
                <div className="text-[11px] text-slate-500">
                  From {rec.givenBy?.name} ·{' '}
                  {new Date(rec.createdAt).toLocaleDateString()}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Request 360 Modal */}
      {showRequestModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              Request 360° Feedback
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!subjectUserId || !reviewerId) return;
                requestMutation.mutate({
                  subjectUserId,
                  reviewerId,
                  relationship,
                  isAnonymous,
                  prompt: prompt.trim() || null,
                });
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Subject Employee *
                </label>
                <select
                  required
                  value={subjectUserId}
                  onChange={(e) => setSubjectUserId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="">Select employee...</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.email})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Reviewer *
                </label>
                <select
                  required
                  value={reviewerId}
                  onChange={(e) => setReviewerId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="">Select reviewer...</option>
                  {users
                    .filter((u) => u.id !== subjectUserId)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.email})
                      </option>
                    ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Relationship
                  </label>
                  <select
                    value={relationship}
                    onChange={(e) =>
                      setRelationship(e.target.value as FeedbackRelationship)
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="PEER">Peer</option>
                    <option value="MANAGER">Manager</option>
                    <option value="DIRECT_REPORT">Direct Report</option>
                    <option value="CROSS_TEAM">Cross-team</option>
                    <option value="STAKEHOLDER">Stakeholder</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 pt-5">
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                  />
                  Anonymous to subject
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRequestModal(false)}
                  className="px-4 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm rounded-lg bg-blue-600 text-white font-medium"
                >
                  Send Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Answer 360 Modal */}
      {answeringReq && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              360° Feedback for {answeringReq.subjectUser?.name}
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitFeedbackMutation.mutate({
                  id: answeringReq.id,
                  data: {
                    overallRating: Number(overallRating),
                    strengths,
                    improvements: improvements.trim() || null,
                  },
                });
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Overall Rating (1–5)
                </label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  step={0.5}
                  required
                  value={overallRating}
                  onChange={(e) => setOverallRating(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Key Strengths *
                </label>
                <textarea
                  required
                  rows={2}
                  value={strengths}
                  onChange={(e) => setStrengths(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Areas for Improvement
                </label>
                <textarea
                  rows={2}
                  value={improvements}
                  onChange={(e) => setImprovements(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAnsweringReq(null)}
                  className="px-4 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm rounded-lg bg-blue-600 text-white font-medium"
                >
                  Submit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Give Recognition Modal */}
      {showRecModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              Give Recognition
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!recRecipientId || !message.trim()) return;
                recMutation.mutate({
                  recipientId: recRecipientId,
                  badge,
                  category: 'EXCELLENCE',
                  message: message.trim(),
                });
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Recipient *
                </label>
                <select
                  required
                  value={recRecipientId}
                  onChange={(e) => setRecRecipientId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="">Select colleague...</option>
                  {users
                    .filter((u) => u.id !== user?.id)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Badge
                </label>
                <select
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="STAR_PERFORMER">Star Performer</option>
                  <option value="TEAM_PLAYER">Team Player</option>
                  <option value="DELIVERY_HERO">Delivery Hero</option>
                  <option value="INNOVATOR">Innovator</option>
                  <option value="MENTOR">Mentor</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Message *
                </label>
                <textarea
                  required
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share why they deserve recognition..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRecModal(false)}
                  className="px-4 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm rounded-lg bg-amber-600 text-white font-medium"
                >
                  Post Recognition
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
